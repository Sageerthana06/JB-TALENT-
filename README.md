# JB TALENT

JB TALENT is split into independent frontend and backend applications.

```text
JB-TALENT/
├── frontend/
├── backend/
├── assets/
├── scripts/
├── README.md
└── .gitignore
```

## Frontend

The React/Vite application is in [frontend/](frontend/). Its standalone public site, React portal,
components, styles, and bundled UI assets are preserved.

```powershell
Set-Location E:\Talent\frontend
npm install
npm run dev
```

Vite runs at `http://localhost:5173` and proxies `/api` requests to `http://localhost:5000`.

To use live vacancies and the API-backed React portal instead of sample data, create
`frontend/.env.local`:

```dotenv
VITE_USE_SAMPLE_DATA=false
```

## Backend

The Express API is in [backend/](backend/). Configure private runtime settings in
`backend/.env` (see `backend/.env.example`). Jobs and applications use PostgreSQL. Keep local
CV uploads outside the frontend and any directory exposed by a static file server.

```powershell
Set-Location E:\Talent\backend
npm install
npm run dev
```

The API runs at `http://localhost:5000` by default. API routes are available under `/api`.

## Admin dashboard

### PostgreSQL migration and readiness

Rehearse [backend/db/schema.sql](backend/db/schema.sql) on an isolated restore first. Confirm the
intended database, role, schema and search path. Back up the database and verify recovery before
any cutover. Reconcile legacy JSON records and CV references separately if applicable. The script
does not import them or reconstruct past decisions.

Run the script as its own transaction, with stop-on-error enabled and no outer transaction. It
supports a new installation or the matching jobs and applications tables, with or without the
history table. Preflight rejects incomplete core tables, unexpected column types, missing keys
and incompatible indexes. Investigate failures before retrying. Roll back an aborted transaction
or disconnect that session. The script limits lock waits to 2 seconds and statements to 60 seconds.
Building missing indexes can block writes. Plan a maintenance window or prebuild the specified
indexes concurrently outside the transaction on large installations.

An integer `experience_years` column stops the default migration. Supporting fractional values
requires a table rewrite under an exclusive lock. Only after a successful rehearsal, during a
write pause with enough disk space and downtime, opt in with
`SET jb.allow_experience_rewrite = 'on'` in the same dedicated migration session before the
script. Disconnect afterwards. A conflicting reader or writer causes immediate lock failure.
If the rewrite cannot fit the window, plan an additive numeric column, dual writes, batched
backfill and a verified cutover separately. Already-converted tables skip the rewrite.

Run `SELECT jb_assert_schema_v1()` as the runtime role after migration. It needs schema usage,
function execution, select/insert/update/delete on jobs and applications, and select/insert on
application_status_history. Startup and `GET /api/health` run the same check without applying
migrations. The endpoint returns 503 when the database or schema is unavailable.

Sign in at `/portal/admin/login` or `/admin/login.html`. Use the existing administrator account,
bcrypt password hash and token secret. Serve the portal over HTTPS in production. The dashboard
at `/portal/admin` links to `/portal/admin/applicants`. All dates and date filters use UTC.

Vacancy links and suggestions retain the job ID. Manually entered positions are general
applications. A closing date includes that entire UTC day. Unavailable vacancies return 409.

The dashboard uses `GET /api/admin/dashboard`. The applications API supports `search`, `position`, `jobId`,
`status`, `from` and `to` (inclusive YYYY-MM-DD), `sort` (date, name, reference, position, country,
experience or status), `order` (asc or desc), `page` and `limit` (1–100). The original `/overview`
and `/applicants` API aliases remain available. Under Review and Interview retain the existing
database values `Reviewing` and `Interviewed`. Both label forms are accepted by the API.

The timeline includes submission and subsequent recorded decisions. The admin ID is derived from
the verified normalized account email with SHA-256 and stays the same across sessions. Earlier
transitions cannot be reconstructed. Admin-only CV downloads return the original uploaded file
or a missing-file error. Check legacy Cloudinary assets separately for public delivery settings.

## Run both applications

Open one PowerShell for each application:

```powershell
Set-Location E:\Talent\frontend
npm install
npm run dev
```

```powershell
Set-Location E:\Talent\backend
npm install
npm run dev
```

From the project root, the root development helper can start both:

```powershell
Set-Location E:\Talent
npm run dev
```

## Tests

Set `TEST_DATABASE_URL` in the test process to a dedicated local PostgreSQL test database with
permission to create schemas. The API and browser integration suites use disposable schemas and
temporary upload directories. The browser tests require Playwright Chromium or `CHROMIUM_PATH`.

```powershell
Set-Location E:\Talent\backend
npm test
node --test tests/auth.test.js tests/security.test.js tests/cvValidation.test.js storage/cvStorage.test.js

Set-Location E:\Talent\frontend
node tests/admin-login.mjs
node tests/admin-applications.mjs
```

The separate frontend `npm test` command runs the legacy public-site tests.
