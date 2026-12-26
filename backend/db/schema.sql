-- Run as a standalone transaction in the intended application schema.
-- Stop on the first error. Never run this migration from the web process.
BEGIN;
SET LOCAL lock_timeout = '2s';
SET LOCAL statement_timeout = '60s';

-- A previous installation must never be mistaken for an empty database
-- or a legacy installation if a table disappears.
DO $installed$
BEGIN
  IF to_regprocedure('jb_assert_schema_v1(boolean)') IS NOT NULL AND
     (to_regclass('jobs') IS NULL OR to_regclass('applications') IS NULL OR
      to_regclass('application_status_history') IS NULL) THEN
    RAISE EXCEPTION 'Incomplete installed schema. Investigate missing tables before retrying';
  END IF;
END
$installed$;

-- One versioned contract for migration preflight, postflight and runtime readiness.
-- Use the caller's privileges and resolve all three tables in the same schema.
CREATE OR REPLACE FUNCTION jb_assert_schema_v1(preflight boolean DEFAULT false)
RETURNS boolean LANGUAGE plpgsql STABLE SECURITY INVOKER AS $contract$
DECLARE
  target oid := current_schema()::regnamespace;
  jobs_table oid := to_regclass('jobs');
  apps_table oid := to_regclass('applications');
  history_table oid := to_regclass('application_status_history');
  required record;
  relation oid;
  col text;
  attribute record;
  constraint_ok boolean;
BEGIN
  IF target IS NULL OR current_setting('transaction_read_only') = 'on' THEN
    RAISE EXCEPTION 'A writable application schema is required';
  END IF;
  IF preflight AND jobs_table IS NULL AND apps_table IS NULL AND history_table IS NULL THEN
    RETURN true; -- New installation only. Never recreate one missing core table.
  END IF;

  FOR required IN SELECT * FROM (VALUES
    ('jobs', jobs_table, 'SELECT INSERT UPDATE DELETE'),
    ('applications', apps_table, 'SELECT INSERT UPDATE DELETE'),
    ('application_status_history', history_table, 'SELECT INSERT')
  ) AS spec(name, rel, privileges)
  LOOP
    IF preflight AND required.name = 'application_status_history' AND required.rel IS NULL THEN
      CONTINUE; -- Supported upgrade from the pre-history schema.
    END IF;
    IF NOT EXISTS (SELECT FROM pg_class WHERE oid = required.rel AND relnamespace = target
                   AND relkind = 'r' AND relpersistence = 'p') THEN
      RAISE EXCEPTION 'Missing or incompatible application table %', required.name;
    END IF;
    FOREACH col IN ARRAY string_to_array(required.privileges, ' ') LOOP
      IF NOT has_table_privilege(required.rel, col) THEN
        RAISE EXCEPTION 'Missing % privilege on %', col, required.name;
      END IF;
    END LOOP;
  END LOOP;

  FOR required IN SELECT * FROM (VALUES
    (jobs_table, 'text', true, 'id title company location status description'),
    (jobs_table, 'text', false, 'company_description work_mode category type experience_level salary deadline summary image_url'),
    (jobs_table, 'boolean', true, 'featured urgent'),
    (jobs_table, 'text[]', true, 'responsibilities requirements skills'),
    (jobs_table, 'timestamptz', true, 'posted_at created_at updated_at'),
    (apps_table, 'text', true, 'id application_reference status notes'),
    (apps_table, 'text', false, 'job_id position full_name email phone country city address preferred_location current_job_title experience education education_history languages proficiencies current_salary expected_salary linkedin_url cover_letter cv_original_name cv_stored_name cv_url'),
    (apps_table, 'double precision', false, 'experience_years'),
    (apps_table, 'bigint', false, 'cv_size'),
    (apps_table, 'boolean', true, 'privacy_consent'),
    (apps_table, 'text[]', true, 'skills'),
    (apps_table, 'timestamptz', true, 'created_at updated_at submitted_at'),
    (history_table, 'bigint', true, 'id'),
    (history_table, 'text', true, 'application_id from_status to_status admin_id'),
    (history_table, 'timestamptz', true, 'changed_at')
  ) AS spec(rel, datatype, mandatory, columns)
  LOOP
    IF required.rel IS NULL THEN CONTINUE; END IF;
    FOREACH col IN ARRAY string_to_array(required.columns, ' ') LOOP
      SELECT atttypid, attnotnull, attidentity, atthasdef INTO attribute
        FROM pg_attribute WHERE attrelid = required.rel AND attname = col AND NOT attisdropped;
      IF NOT FOUND THEN
        IF preflight AND required.rel = jobs_table AND col = 'image_url' THEN
          CONTINUE;
        END IF;
        RAISE EXCEPTION 'Missing column or incorrect nullability on %.%', required.rel::regclass, col;
      END IF;
      IF attribute.attnotnull <> required.mandatory THEN
        RAISE EXCEPTION 'Missing column or incorrect nullability on %.%', required.rel::regclass, col;
      END IF;
      IF preflight AND col = 'experience_years' AND attribute.atttypid = 'integer'::regtype THEN
        IF current_setting('jb.allow_experience_rewrite', true) IS DISTINCT FROM 'on' THEN
          RAISE EXCEPTION 'Integer experience_years requires a planned rewrite. See README before opting in';
        END IF;
      ELSIF attribute.atttypid <> required.datatype::regtype THEN
        RAISE EXCEPTION 'Incorrect type on %.%', required.rel::regclass, col;
      END IF;
      IF required.rel = history_table AND
         ((col = 'id' AND attribute.attidentity <> 'a') OR (col = 'changed_at' AND NOT attribute.atthasdef)) THEN
        RAISE EXCEPTION 'Invalid generated history field %', col;
      END IF;
    END LOOP;
  END LOOP;

  -- Check keys by actual columns, including the target and deletion action.
  FOR required IN SELECT * FROM (VALUES
    (jobs_table, 'p', 'id', NULL::oid, NULL::text),
    (apps_table, 'p', 'id', NULL, NULL),
    (apps_table, 'u', 'application_reference', NULL, NULL),
    (apps_table, 'f', 'job_id', jobs_table, 'n'),
    (history_table, 'p', 'id', NULL, NULL),
    (history_table, 'f', 'application_id', apps_table, 'c')
  ) AS spec(rel, kind, field, parent, on_delete)
  LOOP
    IF required.rel IS NULL THEN CONTINUE; END IF;
    SELECT EXISTS (
      SELECT FROM pg_constraint c
      JOIN pg_attribute a ON a.attrelid = c.conrelid AND c.conkey = ARRAY[a.attnum]
      WHERE c.conrelid = required.rel AND c.contype::text = required.kind
        AND a.attname = required.field AND c.convalidated
        AND (required.parent IS NULL OR (c.confrelid = required.parent AND c.confdeltype::text = required.on_delete
             AND c.confkey = ARRAY[(SELECT attnum FROM pg_attribute WHERE attrelid = required.parent AND attname = 'id')]))
    ) INTO constraint_ok;
    IF NOT constraint_ok THEN
      RAISE EXCEPTION 'Missing or incompatible key on %.%', required.rel::regclass, required.field;
    END IF;
  END LOOP;

  FOR required IN SELECT * FROM (VALUES
    (jobs_table, 'jobs_status_check'),
    (apps_table, 'applications_status_check'),
    (apps_table, 'applications_experience_years_check'),
    (apps_table, 'applications_cv_size_check'),
    (history_table, 'application_status_history_admin_id_check'),
    (history_table, 'application_status_history_check')
  ) AS spec(rel, name)
  LOOP
    IF required.rel IS NOT NULL AND NOT EXISTS (
      SELECT FROM pg_constraint WHERE conrelid = required.rel AND conname = required.name
        AND contype = 'c' AND convalidated
    ) THEN
      RAISE EXCEPTION 'Missing or invalid constraint %', required.name;
    END IF;
  END LOOP;

  -- Missing secondary indexes can be installed by this migration. An existing
  -- index with the wrong definition must not pass CREATE INDEX IF NOT EXISTS.
  FOR required IN SELECT * FROM (VALUES
    (jobs_table, 'jobs_status_idx', 'status'),
    (apps_table, 'applications_job_id_idx', 'job_id'),
    (apps_table, 'applications_status_idx', 'status'),
    (apps_table, 'applications_email_idx', 'email'),
    (apps_table, 'applications_created_at_idx', 'created_at'),
    (history_table, 'application_status_history_application_idx', 'application_id id')
  ) AS spec(rel, name, fields)
  LOOP
    relation := to_regclass(required.name);
    IF preflight AND relation IS NULL THEN CONTINUE; END IF;
    IF NOT EXISTS (
      SELECT FROM pg_index i WHERE i.indexrelid = relation AND i.indrelid = required.rel
        AND i.indisvalid AND i.indisready AND NOT i.indisunique AND i.indpred IS NULL AND i.indexprs IS NULL
        AND ARRAY(SELECT a.attname::text FROM unnest(i.indkey) WITH ORDINALITY k(num, pos)
          JOIN pg_attribute a ON a.attrelid = required.rel AND a.attnum = k.num ORDER BY k.pos)
          = string_to_array(required.fields, ' ')
    ) THEN
      RAISE EXCEPTION 'Missing or incompatible index %', required.name;
    END IF;
  END LOOP;
  RETURN true;
END
$contract$;

SELECT jb_assert_schema_v1(true);

CREATE TABLE IF NOT EXISTS jobs (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  company TEXT NOT NULL,
  company_description TEXT,
  location TEXT NOT NULL,
  work_mode TEXT,
  category TEXT,
  type TEXT,
  experience_level TEXT,
  salary TEXT,
  featured BOOLEAN NOT NULL DEFAULT FALSE,
  urgent BOOLEAN NOT NULL DEFAULT FALSE,
  status TEXT NOT NULL DEFAULT 'Active',
  deadline TEXT,
  summary TEXT,
  description TEXT NOT NULL,
  responsibilities TEXT[] NOT NULL DEFAULT '{}',
  requirements TEXT[] NOT NULL DEFAULT '{}',
  skills TEXT[] NOT NULL DEFAULT '{}',
  image_url TEXT,
  posted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT jobs_status_check CHECK (status IN ('Active', 'Closed', 'Draft'))
);

ALTER TABLE jobs ADD COLUMN IF NOT EXISTS image_url TEXT;

CREATE TABLE IF NOT EXISTS applications (
  id TEXT PRIMARY KEY,
  application_reference TEXT NOT NULL UNIQUE,
  job_id TEXT,
  status TEXT NOT NULL DEFAULT 'New',
  notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  position TEXT,
  full_name TEXT,
  email TEXT,
  phone TEXT,
  country TEXT,
  city TEXT,
  address TEXT,
  preferred_location TEXT,
  current_job_title TEXT,
  experience_years DOUBLE PRECISION,
  experience TEXT,
  education TEXT,
  education_history TEXT,
  languages TEXT,
  proficiencies TEXT,
  current_salary TEXT,
  expected_salary TEXT,
  linkedin_url TEXT,
  cover_letter TEXT,
  privacy_consent BOOLEAN NOT NULL DEFAULT FALSE,
  skills TEXT[] NOT NULL DEFAULT '{}',
  cv_original_name TEXT,
  cv_stored_name TEXT,
  cv_size BIGINT,
  cv_url TEXT,
  CONSTRAINT applications_job_fk FOREIGN KEY (job_id)
    REFERENCES jobs(id)
    ON DELETE SET NULL,
  CONSTRAINT applications_status_check CHECK (
    status IN ('New', 'Reviewing', 'Shortlisted', 'Interviewed', 'Rejected', 'Hired')
  ),
  CONSTRAINT applications_experience_years_check CHECK (
    experience_years IS NULL OR (experience_years >= 0 AND experience_years <= 60)
  ),
  CONSTRAINT applications_cv_size_check CHECK (cv_size IS NULL OR cv_size >= 0)
);

-- Both existing application forms send 1.5 for the 1–2 year range.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_attribute
    WHERE attrelid = 'applications'::regclass AND attname = 'experience_years'
      AND atttypid = 'integer'::regtype AND NOT attisdropped
  ) THEN
    -- Do not queue a rewrite behind a live reader, even with explicit opt-in.
    IF current_setting('jb.allow_experience_rewrite', true) IS DISTINCT FROM 'on' THEN
      RAISE EXCEPTION 'Experience rewrite was not authorized';
    END IF;
    LOCK TABLE applications IN ACCESS EXCLUSIVE MODE NOWAIT;
    ALTER TABLE applications ALTER COLUMN experience_years TYPE DOUBLE PRECISION;
  END IF;
END $$;

-- Prior decisions have no recorded actor. Only log real transitions going forward.
CREATE TABLE IF NOT EXISTS application_status_history (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  application_id TEXT NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
  from_status TEXT NOT NULL,
  to_status TEXT NOT NULL,
  admin_id TEXT NOT NULL CHECK (admin_id <> ''),
  changed_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  CHECK (from_status <> to_status)
);

CREATE INDEX IF NOT EXISTS application_status_history_application_idx
  ON application_status_history (application_id, id);
CREATE INDEX IF NOT EXISTS jobs_status_idx ON jobs (status);
CREATE INDEX IF NOT EXISTS applications_job_id_idx ON applications (job_id);
CREATE INDEX IF NOT EXISTS applications_status_idx ON applications (status);
CREATE INDEX IF NOT EXISTS applications_email_idx ON applications (email);
CREATE INDEX IF NOT EXISTS applications_created_at_idx ON applications (created_at);

SELECT jb_assert_schema_v1();
COMMIT;
