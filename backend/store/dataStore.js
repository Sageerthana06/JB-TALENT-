import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pool } from '../db.js';
import { resolveDefaultVacancyImage, sanitizeVacancyImageUrl } from '../data/vacancies.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_DATA_DIR = path.resolve(__dirname, '../data');
const DEFAULT_DB_FILE = path.join(DEFAULT_DATA_DIR, 'db.json');
const DEFAULT_UPLOADS_DIR = path.resolve(__dirname, '../uploads');

export function getDbFilePath() {
  return process.env.JB_DATA_FILE ? path.resolve(process.env.JB_DATA_FILE) : DEFAULT_DB_FILE;
}

export function getUploadsDir() {
  return process.env.JB_UPLOADS_DIR ? path.resolve(process.env.JB_UPLOADS_DIR) : DEFAULT_UPLOADS_DIR;
}

export const UPLOADS_DIR = getUploadsDir();

function iso(value) {
  if (value === null || value === undefined || value === '') return value;
  if (value instanceof Date) return value.toISOString();
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toISOString();
}

export function normalizeStatus(status) {
  if (status === 'Selected') return 'Hired';
  if (status === 'Under Review') return 'Reviewing';
  if (status === 'Interview') return 'Interviewed';
  return status;
}

export const APPLICATION_STATUSES = ['New', 'Reviewing', 'Shortlisted', 'Interviewed', 'Rejected', 'Hired'];
function normalizeAndValidateApplicationStatus(status) {
  const normalized = normalizeStatus(status);
  if (!APPLICATION_STATUSES.includes(normalized)) {
    throw new Error('Invalid application status.');
  }
  return normalized;
}

function hasOwn(object, key) {
  return Object.prototype.hasOwnProperty.call(object, key);
}

function aliasValue(updates, snakeKey, camelKey, fallback) {
  if (hasOwn(updates, snakeKey)) return updates[snakeKey];
  if (camelKey && hasOwn(updates, camelKey)) return updates[camelKey];
  return fallback;
}

function firstValue(values) {
  for (const value of values) {
    if (value !== undefined && value !== null) return value;
  }
  return undefined;
}

function textValue(value, fallback = '') {
  return value === undefined || value === null ? fallback : String(value);
}

function boolValue(value, fallback = false) {
  if (value === undefined || value === null) return fallback;
  if (typeof value === 'boolean') return value;
  return ['true', '1', 'yes'].includes(String(value).toLowerCase());
}

function arrayValue(value) {
  return Array.isArray(value) ? value : [];
}

export function serializeJob(row) {
  if (!row) return null;
  const postedAt = iso(row.posted_at ?? row.postedAt);
  const createdAt = iso(row.created_at);
  const updatedAt = iso(row.updated_at);
  const imageUrl = sanitizeVacancyImageUrl(row.image_url ?? row.imageUrl) || resolveDefaultVacancyImage(row) || '';
  const job = {
    id: row.id,
    title: row.title,
    company: row.company,
    company_description: row.company_description ?? '',
    companyDescription: row.company_description ?? '',
    location: row.location,
    work_mode: row.work_mode ?? '',
    workMode: row.work_mode ?? '',
    category: row.category ?? '',
    type: row.type ?? '',
    experience_level: row.experience_level ?? '',
    experienceLevel: row.experience_level ?? '',
    salary: row.salary ?? '',
    featured: row.featured ?? false,
    urgent: row.urgent ?? false,
    status: row.status,
    deadline: row.deadline ?? '',
    summary: row.summary ?? '',
    description: row.description,
    responsibilities: arrayValue(row.responsibilities),
    requirements: arrayValue(row.requirements),
    skills: arrayValue(row.skills),
    image_url: imageUrl,
    imageUrl,
    postedAt,
    posted_at: postedAt,
    created_at: createdAt,
    updated_at: updatedAt,
  };
  return job;
}

function serializeApplicant(row) {
  if (!row) return null;
  const reference = row.application_reference;
  const fullName = row.full_name ?? '';
  const position = row.position ?? '';
  const cvFilename = row.cv_original_name ?? '';
  const cvSize = row.cv_size ?? null;
  const createdAt = iso(row.created_at);
  const updatedAt = iso(row.updated_at);
  const submittedAt = iso(row.submitted_at);
  return {
    id: row.id,
    application_reference: reference,
    referenceCode: reference,
    job_id: row.job_id,
    jobId: row.job_id,
    status: normalizeStatus(row.status),
    notes: row.notes ?? '',
    created_at: createdAt,
    updated_at: updatedAt,
    submittedAt,
    position,
    jobTitle: position,
    full_name: fullName,
    fullName,
    email: row.email ?? '',
    phone: row.phone ?? '',
    country: row.country ?? '',
    city: row.city ?? '',
    address: row.address ?? '',
    preferred_location: row.preferred_location ?? '',
    current_job_title: row.current_job_title ?? '',
    experience_years: row.experience_years,
    experience: row.experience ?? '',
    education: row.education ?? '',
    education_history: row.education_history ?? '',
    languages: row.languages ?? '',
    proficiencies: row.proficiencies ?? '',
    current_salary: row.current_salary ?? '',
    expected_salary: row.expected_salary ?? '',
    linkedin_url: row.linkedin_url ?? '',
    cover_letter: row.cover_letter ?? '',
    privacy_consent: row.privacy_consent ?? false,
    skills: arrayValue(row.skills),
    cv_filename: cvFilename,
    resumeOriginalName: cvFilename,
    cv_path: row.cv_stored_name ?? '',
    resumeStoredName: row.cv_stored_name ?? '',
    cv_size: cvSize,
    resumeSize: cvSize,
    cv_url: row.cv_url ?? '',
  };
}

export async function reloadStore() {
  const [jobsResult, applicantsResult] = await Promise.all([
    pool.query('SELECT * FROM jobs'),
    pool.query('SELECT * FROM applications'),
  ]);
  return {
    jobs: jobsResult.rows.map(serializeJob),
    applicants: applicantsResult.rows.map(serializeApplicant),
  };
}

// Deadlines from the admin date input are inclusive UTC calendar dates.
const openVacancy = `status = 'Active' AND (COALESCE(deadline, '') = ''
  OR deadline >= to_char(statement_timestamp() AT TIME ZONE 'UTC', 'YYYY-MM-DD'))`;

export class VacancyUnavailableError extends Error {}

export async function getJobs({ openOnly = false } = {}) {
  const { rows } = await pool.query(
    `SELECT * FROM jobs ${openOnly ? 'WHERE ' + openVacancy : ''}
     ORDER BY COALESCE(created_at, posted_at) DESC NULLS LAST, id ASC`,
  );
  return rows.map(serializeJob);
}

export async function getJobById(id, { openOnly = false } = {}) {
  const { rows } = await pool.query(
    `SELECT * FROM jobs WHERE id = $1 ${openOnly ? 'AND ' + openVacancy : ''}`, [id],
  );
  return rows[0] ? serializeJob(rows[0]) : null;
}

export async function createJob(jobData = {}) {
  const now = new Date().toISOString();
  const id = `job-${crypto.randomUUID().slice(0, 8)}`;
  const postedAt = firstValue([jobData.postedAt, jobData.posted_at]) ?? now;
  const createdAt = firstValue([jobData.created_at]) ?? now;
  const updatedAt = firstValue([jobData.updated_at]) ?? now;
  const payload = {
    title: textValue(firstValue([jobData.title]), ''),
    company: textValue(firstValue([jobData.company]), ''),
    company_description: textValue(firstValue([jobData.company_description, jobData.companyDescription]), ''),
    location: textValue(firstValue([jobData.location]), ''),
    work_mode: textValue(firstValue([jobData.work_mode, jobData.workMode]), ''),
    category: textValue(firstValue([jobData.category]), ''),
    type: textValue(firstValue([jobData.type]), ''),
    experience_level: textValue(firstValue([jobData.experience_level, jobData.experienceLevel]), ''),
    salary: textValue(firstValue([jobData.salary]), ''),
    featured: boolValue(jobData.featured),
    urgent: boolValue(jobData.urgent),
    status: ['Active', 'Closed', 'Draft'].includes(jobData.status) ? jobData.status : 'Active',
    deadline: textValue(jobData.deadline),
    summary: textValue(jobData.summary),
    description: textValue(firstValue([jobData.description]), ''),
    responsibilities: arrayValue(jobData.responsibilities),
    requirements: arrayValue(jobData.requirements),
    skills: arrayValue(jobData.skills),
    image_url: sanitizeVacancyImageUrl(firstValue([jobData.image_url, jobData.imageUrl])),
  };

  const { rows } = await pool.query(
    `INSERT INTO jobs (
      id, title, company, company_description, location, work_mode, category, type,
      experience_level, salary, featured, urgent, status, deadline, summary, description,
      responsibilities, requirements, skills, image_url, posted_at, created_at, updated_at
    ) VALUES (
      $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23
    ) RETURNING *`,
    [
      id,
      payload.title,
      payload.company,
      payload.company_description,
      payload.location,
      payload.work_mode,
      payload.category,
      payload.type,
      payload.experience_level,
      payload.salary,
      payload.featured,
      payload.urgent,
      payload.status,
      payload.deadline,
      payload.summary,
      payload.description,
      payload.responsibilities,
      payload.requirements,
      payload.skills,
      payload.image_url,
      postedAt,
      createdAt,
      updatedAt,
    ],
  );
  return serializeJob(rows[0]);
}

export async function updateJob(id, updates = {}) {
  const { rows: existingRows } = await pool.query('SELECT * FROM jobs WHERE id = $1', [id]);
  if (!existingRows[0]) return null;
  const existing = existingRows[0];
  const status = normalizeStatus(aliasValue(updates, 'status', null, existing.status));
  if (!['Active', 'Closed', 'Draft'].includes(status)) {
    throw new Error('Invalid job status.');
  }
  const updatedAt = new Date().toISOString();
  const { rows } = await pool.query(
    `UPDATE jobs SET
      title = $2, company = $3, company_description = $4, location = $5,
      work_mode = $6, category = $7, type = $8, experience_level = $9, salary = $10,
      featured = $11, urgent = $12, status = $13, deadline = $14, summary = $15,
      description = $16, responsibilities = $17, requirements = $18, skills = $19,
      image_url = $20, updated_at = $21
    WHERE id = $1
    RETURNING *`,
    [
      id,
      textValue(aliasValue(updates, 'title', null, existing.title)),
      textValue(aliasValue(updates, 'company', null, existing.company)),
      textValue(aliasValue(updates, 'company_description', 'companyDescription', existing.company_description)),
      textValue(aliasValue(updates, 'location', null, existing.location)),
      textValue(aliasValue(updates, 'work_mode', 'workMode', existing.work_mode)),
      textValue(aliasValue(updates, 'category', null, existing.category)),
      textValue(aliasValue(updates, 'type', null, existing.type)),
      textValue(aliasValue(updates, 'experience_level', 'experienceLevel', existing.experience_level)),
      textValue(aliasValue(updates, 'salary', null, existing.salary)),
      boolValue(aliasValue(updates, 'featured', null, existing.featured), false),
      boolValue(aliasValue(updates, 'urgent', null, existing.urgent), false),
      status,
      textValue(aliasValue(updates, 'deadline', null, existing.deadline)),
      textValue(aliasValue(updates, 'summary', null, existing.summary)),
      textValue(aliasValue(updates, 'description', null, existing.description)),
      arrayValue(aliasValue(updates, 'responsibilities', null, existing.responsibilities)),
      arrayValue(aliasValue(updates, 'requirements', null, existing.requirements)),
      arrayValue(aliasValue(updates, 'skills', null, existing.skills)),
      sanitizeVacancyImageUrl(aliasValue(updates, 'image_url', 'imageUrl', existing.image_url)),
      updatedAt,
    ],
  );
  return rows[0] ? serializeJob(rows[0]) : null;
}

export async function deleteJob(id) {
  const { rowCount } = await pool.query('DELETE FROM jobs WHERE id = $1', [id]);
  return rowCount > 0;
}

export async function getApplicants() {
  const { rows } = await pool.query(
    'SELECT * FROM applications ORDER BY COALESCE(created_at, submitted_at) DESC NULLS LAST, id ASC',
  );
  return rows.map(serializeApplicant);
}

// Keep salary, cover letter, notes and storage references off the list and dashboard.
const summaryFields = `id, application_reference, full_name, position, country, city,
  experience_years, status, created_at, COALESCE(cv_stored_name <> '', false) AS has_cv`;

const applicationSorts = new Map([
  ['date', 'created_at'], ['name', 'lower(full_name)'], ['reference', 'application_reference'],
  ['position', 'lower(position)'], ['experience', 'experience_years'], ['status', 'status'],
  ['country', 'lower(country)'],
]);

export function isApplicationSort(key) {
  return applicationSorts.has(key);
}

export async function listApplications({ search, status, position, jobId, from, to, page, limit, sort, order }) {
  const conditions = [];
  const values = [];
  const bind = value => '$' + values.push(value);
  if (status) conditions.push(`status = ${bind(status)}`);
  if (position) conditions.push(`position = ${bind(position)}`);
  if (jobId) conditions.push(`job_id = ${bind(jobId)}`);
  if (from) conditions.push(`created_at >= ${bind(from + 'T00:00:00Z')}::timestamptz`);
  if (to) conditions.push(`created_at < ((${bind(to)}::date + 1)::timestamp AT TIME ZONE 'UTC')`);
  if (search) {
    // Treat user-entered percent and underscore characters literally.
    conditions.push(`strpos(lower(concat_ws(' ', full_name, email, application_reference,
      country, city, address, position, current_job_title, array_to_string(skills, ' '))),
      lower(${bind(search)})) > 0`);
  }
  const where = conditions.length ? 'WHERE ' + conditions.join(' AND ') : '';
  const sortColumn = applicationSorts.get(sort);
  const direction = order === 'asc' ? 'ASC' : 'DESC';
  const [count, options] = await Promise.all([
    pool.query(`SELECT count(*) AS total FROM applications ${where}`, values),
    pool.query("SELECT DISTINCT position FROM applications WHERE position <> '' ORDER BY position"),
  ]);
  const total = Number(count.rows[0].total);
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const current = Math.min(page, totalPages);
  const { rows } = await pool.query(
    `SELECT ${summaryFields}, email, phone, job_id FROM applications ${where}
     ORDER BY ${sortColumn} ${direction} NULLS LAST, id ASC
     LIMIT ${bind(limit)} OFFSET ${bind((current - 1) * limit)}`, values,
  );
  return {
    applications: rows, positions: options.rows.map(row => row.position),
    pagination: { total, page: current, limit, totalPages }, total,
  };
}

export async function getApplicationOverview() {
  const [groups, recent] = await Promise.all([
    pool.query(`SELECT job_id, status, to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM') AS month,
      count(*)::integer AS count FROM applications GROUP BY job_id, status, month`),
    pool.query(`SELECT ${summaryFields} FROM applications ORDER BY created_at DESC, id ASC LIMIT 5`),
  ]);
  return { groups: groups.rows, recent: recent.rows };
}

export async function getApplicantById(id) {
  const { rows } = await pool.query('SELECT * FROM applications WHERE id = $1', [id]);
  return rows[0] ? serializeApplicant(rows[0]) : null;
}

function generateReference() {
  const year = new Date().getUTCFullYear();
  return `JBT-${year}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
}

function resolveJobId(value) {
  return !value || value === 'general' ? null : value;
}

export async function createApplicant(applicantData = {}) {
  if (applicantData.status !== undefined) {
    normalizeAndValidateApplicationStatus(applicantData.status);
  }
  const now = new Date().toISOString();
  const id = `app-${crypto.randomUUID().slice(0, 8)}`;
  const jobId = resolveJobId(firstValue([applicantData.job_id, applicantData.jobId]));
  const position = textValue(firstValue([applicantData.position, applicantData.jobTitle]));
  const fullName = textValue(firstValue([applicantData.full_name, applicantData.fullName]));
  const cvOriginalName = textValue(firstValue([
    applicantData.cv_filename,
    applicantData.resumeOriginalName,
  ]));
  const cvStoredName = textValue(firstValue([
    applicantData.cv_path,
    applicantData.resumeStoredName,
  ]));
  const cvSize = firstValue([applicantData.cv_size, applicantData.resumeSize]) ?? null;
  const payload = {
    status: normalizeAndValidateApplicationStatus(firstValue([applicantData.status]) ?? 'New'),
    notes: textValue(applicantData.notes),
    createdAt: iso(firstValue([applicantData.created_at]) ?? now),
    updatedAt: iso(firstValue([applicantData.updated_at]) ?? now),
    submittedAt: iso(firstValue([applicantData.submittedAt]) ?? now),
  };
  const values = [
    jobId,
    payload.status,
    payload.notes,
    payload.createdAt,
    payload.updatedAt,
    payload.submittedAt,
    position,
    fullName,
    textValue(applicantData.email).toLowerCase(),
    textValue(applicantData.phone),
    textValue(applicantData.country),
    textValue(applicantData.city),
    textValue(applicantData.address),
    textValue(firstValue([applicantData.preferred_location, applicantData.preferredLocation])),
    textValue(firstValue([applicantData.current_job_title, applicantData.currentJobTitle])),
    firstValue([applicantData.experience_years, applicantData.experienceYears]) ?? null,
    textValue(applicantData.experience),
    textValue(applicantData.education),
    textValue(applicantData.education_history),
    textValue(applicantData.languages),
    textValue(applicantData.proficiencies),
    textValue(firstValue([applicantData.current_salary, applicantData.currentSalary])),
    textValue(firstValue([applicantData.expected_salary, applicantData.expectedSalary])),
    textValue(firstValue([applicantData.linkedin_url, applicantData.linkedinUrl])),
    textValue(firstValue([applicantData.cover_letter, applicantData.coverLetter])),
    boolValue(firstValue([applicantData.privacy_consent, applicantData.privacyConsent]), false),
    arrayValue(applicantData.skills),
    cvOriginalName,
    cvStoredName,
    cvSize,
    textValue(applicantData.cv_url),
  ];

  // Recheck after CV upload. Lock the selected vacancy only for the insert,
  // taking its current title and inserting zero rows if it closed meanwhile.
  const source = jobId ? `FROM (SELECT title FROM jobs WHERE id = $3 AND ${openVacancy} FOR SHARE) vacancy` : '';
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const reference = generateReference();
    try {
      const { rows } = await pool.query(
        `INSERT INTO applications (
          id, application_reference, job_id, status, notes, created_at, updated_at,
          submitted_at, position, full_name, email, phone, country, city, address,
          preferred_location, current_job_title, experience_years, experience, education,
          education_history, languages, proficiencies, current_salary, expected_salary,
          linkedin_url, cover_letter, privacy_consent, skills, cv_original_name,
          cv_stored_name, cv_size, cv_url
        ) SELECT
          $1,$2,$3,$4,$5,$6,$7,$8,${jobId ? 'COALESCE(vacancy.title, $9)' : '$9'},
          $10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,
          $21,$22,$23,$24,$25,$26,$27,$28,$29,$30,$31,$32,$33
        ${source} RETURNING *`,
        [id, reference, ...values],
      );
      if (!rows.length) throw new VacancyUnavailableError();
      return serializeApplicant(rows[0]);
    } catch (error) {
      if (error instanceof VacancyUnavailableError) throw error;
      if (
        error?.code === '23505'
        && error?.constraint === 'applications_application_reference_key'
        && /application_reference/i.test(error?.detail || '')
      ) {
        continue;
      }
      throw new Error('Unable to create application.');
    }
  }
  throw new Error('Unable to generate a unique application reference.');
}

export async function getApplicationDetails(id, db = pool) {
  const { rows } = await db.query(
    `SELECT a.*, (
       SELECT json_agg(json_build_object(
         'from_status', h.from_status, 'to_status', h.to_status,
         'admin_id', h.admin_id, 'changed_at', h.changed_at
       ) ORDER BY h.id)
       FROM application_status_history h WHERE h.application_id = a.id
     ) AS history
     FROM applications a WHERE a.id = $1`,
    [id],
  );
  if (!rows.length) return null;
  const application = serializeApplicant(rows[0]);
  return {
    ...application,
    timeline: [
      { type: 'submitted', changed_at: application.submittedAt },
      ...(rows[0].history || []).map(event => ({ type: 'status', ...event })),
    ],
  };
}

export async function updateApplicantStatus(id, status, notes, adminId) {
  const next = normalizeAndValidateApplicationStatus(status);
  if (!adminId) throw new Error('Missing administrator ID.');
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    // Lock before reading the previous status so overlapping decisions form a single chain.
    const { rows: [current] } = await client.query(
      'SELECT status, notes FROM applications WHERE id = $1 FOR UPDATE', [id],
    );
    if (!current) {
      await client.query('ROLLBACK');
      return null;
    }
    const nextNotes = notes ?? current.notes;
    if (next !== current.status || nextNotes !== current.notes) {
      await client.query(
        'UPDATE applications SET status = $2, notes = $3, updated_at = clock_timestamp() WHERE id = $1',
        [id, next, nextNotes],
      );
      if (next !== current.status) {
        await client.query(
          `INSERT INTO application_status_history (application_id, from_status, to_status, admin_id)
           VALUES ($1, $2, $3, $4)`,
          [id, current.status, next, adminId],
        );
      }
    }
    const application = await getApplicationDetails(id, client);
    await client.query('COMMIT');
    return application;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

export async function updateApplicant(id, patch = {}) {
  // The upload workflow must never restore a stale status or reviewer note.
  if (hasOwn(patch, 'status') || hasOwn(patch, 'notes')) {
    throw new Error('Use updateApplicantStatus for administrator decisions.');
  }
  const existing = await getApplicantById(id);
  if (!existing) return null;
  const merged = { ...existing, ...patch };
  const jobIdInput = hasOwn(patch, 'job_id')
    ? patch.job_id
    : hasOwn(patch, 'jobId')
      ? patch.jobId
      : merged.job_id;
  const jobId = resolveJobId(jobIdInput);
  const position = textValue(aliasValue(patch, 'position', 'jobTitle', merged.position));
  const fullName = textValue(aliasValue(patch, 'full_name', 'fullName', merged.full_name));
  const cvOriginalName = textValue(aliasValue(patch, 'cv_filename', 'resumeOriginalName', merged.cv_filename));
  const cvStoredName = textValue(aliasValue(patch, 'cv_path', 'resumeStoredName', merged.cv_path));
  const cvSize = aliasValue(patch, 'cv_size', 'resumeSize', merged.cv_size) ?? null;
  const { rows } = await pool.query(
    `UPDATE applications SET
      job_id = $2, position = $3, full_name = $4, email = $5,
      phone = $6, country = $7, city = $8, address = $9, preferred_location = $10,
      current_job_title = $11, experience_years = $12, experience = $13, education = $14,
      education_history = $15, languages = $16, proficiencies = $17, current_salary = $18,
      expected_salary = $19, linkedin_url = $20, cover_letter = $21,
      privacy_consent = $22, skills = $23, cv_original_name = $24, cv_stored_name = $25,
      cv_size = $26, cv_url = $27, updated_at = NOW()
    WHERE id = $1
    RETURNING *`,
    [
      id,
      jobId,
      position,
      fullName,
      textValue(aliasValue(patch, 'email', null, merged.email)).toLowerCase(),
      textValue(aliasValue(patch, 'phone', null, merged.phone)),
      textValue(aliasValue(patch, 'country', null, merged.country)),
      textValue(aliasValue(patch, 'city', null, merged.city)),
      textValue(aliasValue(patch, 'address', null, merged.address)),
      textValue(aliasValue(patch, 'preferred_location', 'preferredLocation', merged.preferred_location)),
      textValue(aliasValue(patch, 'current_job_title', 'currentJobTitle', merged.current_job_title)),
      aliasValue(patch, 'experience_years', 'experienceYears', merged.experience_years) ?? null,
      textValue(aliasValue(patch, 'experience', null, merged.experience)),
      textValue(aliasValue(patch, 'education', null, merged.education)),
      textValue(aliasValue(patch, 'education_history', 'educationHistory', merged.education_history)),
      textValue(aliasValue(patch, 'languages', null, merged.languages)),
      textValue(aliasValue(patch, 'proficiencies', null, merged.proficiencies)),
      textValue(aliasValue(patch, 'current_salary', 'currentSalary', merged.current_salary)),
      textValue(aliasValue(patch, 'expected_salary', 'expectedSalary', merged.expected_salary)),
      textValue(aliasValue(patch, 'linkedin_url', 'linkedinUrl', merged.linkedin_url)),
      textValue(aliasValue(patch, 'cover_letter', 'coverLetter', merged.cover_letter)),
      boolValue(aliasValue(patch, 'privacy_consent', 'privacyConsent', merged.privacy_consent), false),
      arrayValue(aliasValue(patch, 'skills', null, merged.skills)),
      cvOriginalName,
      cvStoredName,
      cvSize,
      textValue(aliasValue(patch, 'cv_url', null, merged.cv_url)),
    ],
  );
  return rows[0] ? serializeApplicant(rows[0]) : null;
}
