import fs from 'node:fs';
import path from 'node:path';
import { Router } from 'express';
import { createHash } from 'node:crypto';
import { MemoryStore, rateLimit } from 'express-rate-limit';
import { JOB_CATEGORIES, JOB_TYPES } from '../data/seedData.js';
import { sanitizeVacancyImageUrl, VACANCY_IMAGE_PRESETS } from '../data/vacancies.js';
import {
  adminCookie, createAdminSession, normalizeAdminEmail, requireAdmin, revokeAdminSession,
  sessionLifetimeMs, validateServerConfig, verifyAdminToken, verifyCredentials,
} from '../middleware/auth.js';
import {
  createJob,
  deleteJob,
  APPLICATION_STATUSES,
  getApplicantById,
  getApplicationDetails,
  getApplicationOverview,
  isApplicationSort,
  listApplications,
  normalizeStatus,
  getApplicants,
  getJobById,
  getJobs,
  getUploadsDir,
  updateApplicantStatus,
  updateJob,
} from '../store/dataStore.js';
import { createCvStorage, parseStoredCv } from '../storage/cvStorage.js';

export { APPLICATION_STATUSES };

const router = Router();
const cvStorage = createCvStorage();

function serializeApplication(app) {
  const { cv_path, cv_url, resumeStoredName, ...safe } = app;
  return {
    ...safe,
    has_cv: app.has_cv ?? Boolean(cv_path || resumeStoredName),
    referenceCode: app.application_reference,
    fullName: app.full_name,
    jobTitle: app.position,
    jobId: app.job_id,
    submittedAt: app.submittedAt || app.created_at,
  };
}

function applicationQuery(query) {
  const keys = ['search', 'status', 'position', 'jobId', 'from', 'to', 'page', 'limit', 'sort', 'order'];
  for (const [key, value] of Object.entries(query)) {
    if (!keys.includes(key) || typeof value !== 'string' || value.length > 250 || value.includes('\0')) return null;
  }
  const { search = '', position = '', jobId = '', from, to, page = '1', limit = '10',
    sort = 'date', order = 'desc' } = query;
  const status = normalizeStatus(query.status === 'All' ? '' : query.status);
  if ((status && !APPLICATION_STATUSES.includes(status)) || !isApplicationSort(sort)
    || !['asc', 'desc'].includes(order) || !/^[1-9]\d{0,8}$/.test(page)
    || !/^[1-9]\d{0,2}$/.test(limit) || Number(limit) > 100) return null;

  for (const date of [from, to]) {
    if (date === undefined) continue;
    if (!/^[1-9]\d{3}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date))
      || new Date(date).toISOString().slice(0, 10) !== date) return null;
  }
  if (from && to && from > to) return null;
  return {
    search: search.trim(), status, position: position === 'All' ? '' : position,
    jobId: jobId === 'All' ? '' : jobId, from, to, sort, order, page: Number(page), limit: Number(limit),
  };
}

function validateApplicationId(req, res, next) {
  if (!/^[a-z0-9][a-z0-9_-]{0,127}$/i.test(req.params.id)) {
    return res.status(400).json({ error: 'Invalid application ID.' });
  }
  next();
}

function summarizeApplications(groups, jobs) {
  const totals = Object.fromEntries(APPLICATION_STATUSES.map(status => [status, 0]));
  const byJob = new Map();
  const byMonth = new Map();
  for (const { job_id, status, month, count } of groups) {
    totals[status] += count;
    const job = byJob.get(job_id) || { totalApplicants: 0, shortlistedCount: 0 };
    const trend = byMonth.get(month) || {
      month, applications: 0, shortlisted: 0, interview: 0, hired: 0, selected: 0,
    };
    job.totalApplicants += count;
    trend.applications += count;
    if (['Shortlisted', 'Interviewed', 'Hired'].includes(status)) {
      job.shortlistedCount += count;
      trend.shortlisted += count;
    }
    if (status === 'Interviewed') trend.interview += count;
    if (status === 'Hired') {
      trend.hired += count;
      trend.selected += count;
    }
    byJob.set(job_id, job);
    byMonth.set(month, trend);
  }
  const monthlyTrends = [...byMonth.values()].sort((a, b) => a.month.localeCompare(b.month))
    .slice(-12).map(trend => ({
      ...trend,
      month: new Date(trend.month + '-01T00:00:00Z').toLocaleDateString('en-US', {
        month: 'short', year: '2-digit', timeZone: 'UTC',
      }),
    }));
  const categories = new Map();
  const jobPerformance = jobs.map(({ id, title, company, category, status }) => {
    const stats = byJob.get(id) || { totalApplicants: 0, shortlistedCount: 0 };
    if (category) {
      const entry = categories.get(category) || { category, jobCount: 0, applicantCount: 0 };
      entry.jobCount++;
      entry.applicantCount += stats.totalApplicants;
      categories.set(category, entry);
    }
    return { id, title, company, category, status, ...stats };
  }).sort((a, b) => b.totalApplicants - a.totalApplicants).slice(0, 6);
  const totalApplications = Object.values(totals).reduce((sum, count) => sum + count, 0);
  const rate = n => totalApplications ? Math.round(n * 100 / totalApplications) : 0;
  return {
    kpis: {
      totalApplications, totalApplicants: totalApplications,
      newApplications: totals.New, underReview: totals.Reviewing, shortlisted: totals.Shortlisted,
      interview: totals.Interviewed, hired: totals.Hired, selected: totals.Hired, rejected: totals.Rejected,
      activeJobs: jobs.filter(job => job.status === 'Active').length, totalJobs: jobs.length,
    },
    analytics: {
      monthlyTrends, jobPerformance,
      categoryBreakdown: [...categories.values()].sort((a, b) => b.applicantCount - a.applicantCount),
      conversionRates: {
        shortlistRate: rate(totals.Shortlisted + totals.Interviewed + totals.Hired),
        selectionRate: rate(totals.Hired), rejectionRate: rate(totals.Rejected),
      },
    },
  };
}
// The IP limiter runs before body parsing. This second limit follows the account across IPs.
const accountWindow = 15 * 60_000;
const accountAttempts = 5;

class LoginAttemptStore extends MemoryStore {
  async increment(key) {
    const counter = await super.increment(key);
    // Give the fifth attempt a full lockout window. Blocked retries cannot extend it.
    if (counter.totalHits === accountAttempts) {
      counter.resetTime = new Date(Date.now() + accountWindow);
    }
    return counter;
  }
}

const accountLimit = rateLimit({
  windowMs: accountWindow,
  limit: accountAttempts,
  store: new LoginAttemptStore(),
  keyGenerator: (req) => createHash('sha256').update(normalizeAdminEmail(req.body.email)).digest('hex'),
  skip: (req) => !req.is('application/json') || !normalizeAdminEmail(req.body?.email) ||
    typeof req.body?.password !== 'string' || !req.body.password,
  requestPropertyName: 'accountLimit',
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Too many login attempts. Please try again later.' },
});

router.post('/login', accountLimit, async (req, res) => {
  try {
    // Both login clients send JSON. Block simple cross-site form submissions.
    if (!req.is('application/json')) {
      return res.status(415).json({ error: 'Login requires application/json.' });
    }
    const { email = '', password = '' } = req.body || {};
    const normalizedEmail = normalizeAdminEmail(email);
    if (!normalizedEmail || typeof password !== 'string' || !password) {
      return res.status(400).json({ error: 'Email address and password are required.' });
    }
    let cfg;
    try {
      cfg = validateServerConfig();
    } catch {
      return res.status(503).json({
        error: 'Administrator authentication is not configured.',
      });
    }
    if (!(await verifyCredentials(normalizedEmail, password, cfg))) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }
    await accountLimit.resetKey(req.accountLimit.key);
    const previous = verifyAdminToken(req.cookies?.jb_admin);
    if (previous) revokeAdminSession(previous.id);
    const { token, admin, csrfToken } = createAdminSession(cfg);
    res.cookie('jb_admin', token, { ...adminCookie, maxAge: sessionLifetimeMs });
    return res.json({ admin, csrfToken });
  } catch {
    return res.status(500).json({ error: 'Unable to process administrator login.' });
  }
});

router.post('/logout', requireAdmin, (req, res) => {
  revokeAdminSession(req.adminSessionId);
  res.clearCookie('jb_admin', adminCookie);
  res.json({ ok: true });
});

// The login page can be opened while signed out. Never cache session state.
router.get('/session', (req, res) => {
  const session = verifyAdminToken(req.cookies?.jb_admin);
  if (!session) return res.json({ admin: null });
  return res.json({ admin: session.admin, csrfToken: session.csrfToken });
});

// GET /api/admin/me
router.get('/me', requireAdmin, (req, res) => {
  res.json({ admin: req.admin });
});

router.get(['/dashboard', '/overview'], requireAdmin, async (_req, res) => {
  try {
    const [{ groups, recent }, jobs] = await Promise.all([getApplicationOverview(), getJobs()]);
    res.json({ ...summarizeApplications(groups, jobs), recentApplicants: recent.map(serializeApplication) });
  } catch {
    return res.status(500).json({ error: 'Unable to load admin overview.' });
  }
});

router.get(['/applications', '/applicants'], requireAdmin, async (req, res) => {
  const filters = applicationQuery(req.query);
  if (!filters) return res.status(400).json({ error: 'Invalid filters, sort order or page settings.' });
  try {
    const result = await listApplications(filters);
    const applications = result.applications.map(serializeApplication);
    res.json({ ...result, applications, applicants: applications });
  } catch {
    return res.status(500).json({ error: 'Unable to load applications.' });
  }
});
// CSV export
async function handleExportCsv(_req, res) {
  try {
    const applicants = await getApplicants();
    const escapeCsv = (val) => {
      const raw = String(val ?? '');
      const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
      return `"${safe.replace(/"/g, '""')}"`;
    };
    const headers = [
      'Reference',
      'Full Name',
      'Email',
      'Phone',
      'Country',
      'City',
      'Position',
      'Preferred Location',
      'Current Job Title',
      'Experience Years',
      'Education',
      'Expected Salary',
      'Status',
      'Skills',
      'Submitted At',
    ];
    const rows = applicants.map((a) => [
      escapeCsv(a.application_reference || a.referenceCode),
      escapeCsv(a.full_name || a.fullName),
      escapeCsv(a.email),
      escapeCsv(a.phone),
      escapeCsv(a.country),
      escapeCsv(a.city || a.address),
      escapeCsv(a.position || a.jobTitle),
      escapeCsv(a.preferred_location),
      escapeCsv(a.current_job_title),
      escapeCsv(a.experience_years ?? ''),
      escapeCsv(a.education),
      escapeCsv(a.expected_salary),
      escapeCsv(a.status),
      escapeCsv((a.skills || []).join('; ')),
      escapeCsv(a.created_at || a.submittedAt),
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="jb-talent-applicants-report.csv"');
    res.send(csv);
  } catch {
    return res.status(500).json({ error: 'Unable to export applications.' });
  }
}

router.get('/applications/export', requireAdmin, handleExportCsv);
router.get('/applicants/export', requireAdmin, handleExportCsv);

function sendApplication(res, application) {
  if (!application) return res.status(404).json({ error: 'Application record not found.' });
  const record = serializeApplication(application);
  return res.json({ application: record, applicant: record });
}

router.get(['/applications/:id', '/applicants/:id'], requireAdmin, validateApplicationId, async (req, res) => {
  try {
    return sendApplication(res, await getApplicationDetails(req.params.id));
  } catch {
    return res.status(500).json({ error: 'Unable to load application.' });
  }
});

router.patch(['/applications/:id/status', '/applicants/:id/status'], requireAdmin, validateApplicationId, async (req, res) => {
  const { status, notes } = req.body || {};
  const canonicalStatus = normalizeStatus(status);
  if (!req.is('application/json') || !APPLICATION_STATUSES.includes(canonicalStatus)
    || Object.keys(req.body).some(key => !['status', 'notes'].includes(key))
    || (notes !== undefined && (typeof notes !== 'string' || notes.length > 5000 || notes.includes('\0')))) {
    return res.status(400).json({ error: 'Provide a valid application status and up to 5,000 characters of notes.' });
  }
  try {
    const updated = await updateApplicantStatus(req.params.id, canonicalStatus, notes, req.adminId);
    return sendApplication(res, updated);
  } catch {
    return res.status(500).json({ error: 'Unable to update application status.' });
  }
});

router.get(['/applications/:id/cv', '/applicants/:id/resume'], requireAdmin, validateApplicationId, async (req, res) => {
  const unavailable = () => res.status(404).json({ error: 'No uploaded CV is available.' });
  try {
    const applicant = await getApplicantById(req.params.id);
    if (!applicant) return res.status(404).json({ error: 'Application record not found.' });
    const stored = parseStoredCv(applicant.cv_path);
    if (!stored) return unavailable();
    const filename = path.basename(applicant.cv_filename || 'Candidate_CV.pdf').replace(/[\x00-\x1f"\\/]/g, '_');
    if (stored.provider === 'cloudinary') {
      const bytes = await cvStorage.download(stored);
      return res.attachment(filename).type('application/octet-stream').send(bytes);
    }

    const name = stored.storedName;
    if (!/^[^.:/\\][^:/\\]*\.(pdf|docx?)$/i.test(name)) return unavailable();
    const file = path.join(getUploadsDir(), name);
    const info = await fs.promises.lstat(file);
    if (!info.isFile()) return unavailable();
    const bytes = await fs.promises.readFile(file);
    return res.attachment(filename).type('application/octet-stream').send(bytes);
  } catch (error) {
    if (error.code === 'ENOENT' || error.status === 404) return unavailable();
    return res.status(500).json({ error: 'Unable to download CV.' });
  }
});
// GET /api/admin/jobs - All vacancies with applicant counts
router.get('/jobs', requireAdmin, async (_req, res) => {
  try {
    const applicants = await getApplicants();
    const jobs = (await getJobs()).map((job) => ({
      ...job,
      applicantCount: applicants.filter((a) => (a.job_id || a.jobId) === job.id).length,
    }));
    res.json({ jobs, categories: JOB_CATEGORIES, types: JOB_TYPES, imagePresets: VACANCY_IMAGE_PRESETS });
  } catch {
    return res.status(500).json({ error: 'Unable to load jobs.' });
  }
});

function sanitizeJobPayload(body = {}) {
  const toList = (val) => {
    if (Array.isArray(val)) return val.map((item) => String(item).trim()).filter(Boolean);
    if (typeof val === 'string') {
      return val
        .split(/\r?\n|,/)
        .map((item) => item.trim())
        .filter(Boolean);
    }
    return [];
  };

  const toLines = (val) => {
    if (Array.isArray(val)) return val.map((item) => String(item).trim()).filter(Boolean);
    if (typeof val === 'string') {
      return val
        .split(/\r?\n/)
        .map((item) => item.trim())
        .filter(Boolean);
    }
    return [];
  };

  return {
    title: String(body.title || '').trim(),
    company: String(body.company || '').trim(),
    companyDescription: String(body.companyDescription || '').trim(),
    location: String(body.location || '').trim(),
    workMode: String(body.workMode || '').trim(),
    category: String(body.category || '').trim(),
    type: String(body.type || '').trim(),
    experienceLevel: String(body.experienceLevel || '').trim(),
    salary: String(body.salary || '').trim(),
    featured: Boolean(body.featured),
    urgent: Boolean(body.urgent),
    status: ['Active', 'Closed', 'Draft'].includes(body.status) ? body.status : 'Active',
    deadline: String(body.deadline || '').trim(),
    summary: String(body.summary || '').trim(),
    description: String(body.description || '').trim(),
    responsibilities: toLines(body.responsibilities),
    requirements: toLines(body.requirements),
    skills: toList(body.skills),
    imageUrl: sanitizeVacancyImageUrl(body.imageUrl ?? body.image_url),
  };
}

// POST /api/admin/jobs
router.post('/jobs', requireAdmin, async (req, res) => {
  try {
    const payload = sanitizeJobPayload(req.body);
    if (!payload.title || !payload.company || !payload.location || !payload.description) {
      return res.status(400).json({ error: 'Job title, company, location, and description are required.' });
    }
    if (!payload.summary) {
      payload.summary = payload.description.slice(0, 145) + (payload.description.length > 145 ? '...' : '');
    }
    const created = await createJob(payload);
    res.status(201).json({ job: created });
  } catch {
    return res.status(500).json({ error: 'Unable to create job vacancy.' });
  }
});

// PUT /api/admin/jobs/:id
router.put('/jobs/:id', requireAdmin, async (req, res) => {
  try {
    const existing = await getJobById(req.params.id);
    if (!existing) {
      return res.status(404).json({ error: 'Job vacancy not found.' });
    }
    const payload = sanitizeJobPayload({ ...existing, ...req.body });
    if (!payload.title || !payload.company || !payload.location || !payload.description) {
      return res.status(400).json({ error: 'Job title, company, location, and description are required.' });
    }
    const updated = await updateJob(req.params.id, payload);
    res.json({ job: updated });
  } catch {
    return res.status(500).json({ error: 'Unable to update job vacancy.' });
  }
});

// DELETE /api/admin/jobs/:id
router.delete('/jobs/:id', requireAdmin, async (req, res) => {
  try {
    const removed = await deleteJob(req.params.id);
    if (!removed) {
      return res.status(404).json({ error: 'Job vacancy not found.' });
    }
    res.json({ success: true, message: 'Job vacancy deleted.' });
  } catch {
    return res.status(500).json({ error: 'Unable to delete job vacancy.' });
  }
});

export default router;
