import fs from 'node:fs';
import path from 'node:path';
import { Router } from 'express';
import { JOB_CATEGORIES, JOB_TYPES } from '../data/seedData.js';
import {
  isAdminConfigured, issueAdminToken, normalizeAdminEmail, requireAdmin, verifyAdminToken, verifyCredentials,
} from '../middleware/auth.js';
import {
  createJob,
  deleteJob,
  getApplicantById,
  getApplicants,
  getJobById,
  getJobs,
  getUploadsDir,
  updateApplicantStatus,
  updateJob,
} from '../store/dataStore.js';
import { generateApplicantResumePdf } from '../utils/pdfGenerator.js';

const router = Router();

export const APPLICATION_STATUSES = [
  'New',
  'Reviewing',
  'Shortlisted',
  'Interviewed',
  'Rejected',
  'Hired',
];
const VALID_STATUSES = new Set(APPLICATION_STATUSES);

function serializeApplication(app) {
  const { cv_path, resumeStoredName, ...safeFields } = app;
  const applicationReference = app.application_reference || app.referenceCode || '';
  const fullName = app.full_name || app.fullName || '';
  const position = app.position || app.jobTitle || '';
  const cvFilename = app.cv_filename || app.resumeOriginalName || '';
  const cvSize = app.cv_size ?? app.resumeSize ?? null;
  const createdAt = app.created_at || app.submittedAt || '';
  const updatedAt = app.updated_at || createdAt;

  return {
    ...safeFields,
    status: getNormalizedStatus(app.status),
    application_reference: applicationReference,
    referenceCode: applicationReference,
    full_name: fullName,
    fullName,
    position,
    jobTitle: position,
    cv_filename: cvFilename,
    resumeOriginalName: cvFilename,
    cv_size: cvSize,
    resumeSize: cvSize,
    created_at: createdAt,
    updated_at: updatedAt,
    submittedAt: createdAt,
  };
}

function getNormalizedStatus(status) {
  if (status === 'Selected') return 'Hired';
  if (status === 'Under Review') return 'Reviewing';
  if (status === 'Interview') return 'Interviewed';
  return status;
}

function buildMonthlyTrends(applicants) {
  if (!applicants.length) return [];

  const buckets = new Map();
  for (const app of applicants) {
    const rawDate = app.created_at || app.submittedAt;
    if (!rawDate) continue;
    const parsed = new Date(rawDate);
    if (Number.isNaN(parsed.getTime())) continue;

    const year = parsed.getUTCFullYear();
    const monthIndex = parsed.getUTCMonth();
    const sortKey = `${year}-${String(monthIndex + 1).padStart(2, '0')}`;
    const label = parsed.toLocaleString('en-US', { month: 'short', timeZone: 'UTC' });

    if (!buckets.has(sortKey)) {
      buckets.set(sortKey, { sortKey, month: label, applications: 0, shortlisted: 0, selected: 0 });
    }
    const entry = buckets.get(sortKey);
    entry.applications += 1;

    const st = getNormalizedStatus(app.status);
    if (st === 'Shortlisted' || st === 'Interview' || st === 'Hired') {
      entry.shortlisted += 1;
    }
    if (st === 'Hired') {
      entry.selected += 1;
    }
  }

  return Array.from(buckets.values())
    .sort((a, b) => a.sortKey.localeCompare(b.sortKey))
    .slice(-12)
    .map(({ month, applications, shortlisted, selected }) => ({
      month,
      applications,
      shortlisted,
      selected,
    }));
}

function queryApplications(query = {}) {
  const { search = '', status = '', position = '', jobId = '' } = query;
  const term = String(search).trim().toLowerCase();
  const statusFilter = String(status).trim();
  const positionFilter = String(position).trim();
  const jobFilter = String(jobId).trim();

  const rawPage = Number.parseInt(query.page, 10);
  const rawLimit = Number.parseInt(query.limit, 10);
  const limit = Number.isNaN(rawLimit) ? 10 : Math.min(100, Math.max(1, rawLimit));

  const allApplicants = getApplicants().slice().sort((a, b) => {
    const tB = new Date(b.created_at || b.submittedAt || 0).getTime();
    const tA = new Date(a.created_at || a.submittedAt || 0).getTime();
    return tB - tA;
  });

  const positions = Array.from(
    new Set(allApplicants.map((app) => app.position || app.jobTitle).filter(Boolean)),
  ).sort((a, b) => a.localeCompare(b));

  let filtered = allApplicants;

  if (statusFilter && statusFilter !== 'All') {
    filtered = filtered.filter((app) => getNormalizedStatus(app.status) === statusFilter);
  }

  if (positionFilter && positionFilter !== 'All') {
    filtered = filtered.filter((app) => (app.position || app.jobTitle) === positionFilter);
  }

  if (jobFilter && jobFilter !== 'All') {
    filtered = filtered.filter((app) => (app.job_id || app.jobId) === jobFilter);
  }

  if (term) {
    filtered = filtered.filter((app) => {
      const haystack = [
        app.full_name || app.fullName,
        app.email,
        app.country,
        app.city,
        app.address,
        app.position || app.jobTitle,
        app.current_job_title,
        app.application_reference || app.referenceCode,
        ...(app.skills || []),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(term);
    });
  }

  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const page = Number.isNaN(rawPage) ? 1 : Math.min(totalPages, Math.max(1, rawPage));
  const start = (page - 1) * limit;
  const paged = filtered.slice(start, start + limit).map(serializeApplication);

  return {
    applications: paged,
    applicants: paged,
    positions,
    pagination: {
      total,
      page,
      limit,
      totalPages,
    },
    total,
  };
}

// POST /api/admin/login
const failedAttempts = new Map();
router.post('/login', async (req, res) => {
  const { email = '', password = '' } = req.body || {};
  const normalizedEmail = normalizeAdminEmail(email);
  let attempt = failedAttempts.get(normalizedEmail) || { count: 0, lockedUntil: 0 };
  if (attempt.lockedUntil && attempt.lockedUntil <= Date.now()) {
    attempt = { count: 0, lockedUntil: 0 };
  }
  if (attempt.lockedUntil > Date.now()) {
    return res.status(423).json({ error: 'Too many failed attempts. Try again in 15 minutes.' });
  }
  if (!normalizedEmail || typeof password !== 'string' || !password) {
    return res.status(400).json({ error: 'Email address and password are required.' });
  }
  if (!isAdminConfigured()) {
    return res.status(503).json({
      error: 'Administrator authentication is not configured.',
    });
  }
  if (!(await verifyCredentials(normalizedEmail, password))) {
    attempt.count += 1;
    if (attempt.count >= 5) attempt.lockedUntil = Date.now() + 15 * 60 * 1000;
    failedAttempts.set(normalizedEmail, attempt);
    return res.status(401).json({ error: 'Invalid email or password' });
  }
  failedAttempts.delete(normalizedEmail);
  const token = issueAdminToken(normalizedEmail);
  res.cookie('jb_admin', token, {
    httpOnly: true,
    secure: true,
    sameSite: 'lax',
    maxAge: 8 * 60 * 60 * 1000,
  });
  return res.json({
    token,
    admin: {
      email: normalizedEmail,
      name: 'JB Talent Executive Admin',
      role: 'Recruitment Operations Director',
    },
  });
});

router.post('/logout', (_req, res) => {
  res.clearCookie('jb_admin', { httpOnly: true, sameSite: 'lax', secure: true });
  res.json({ ok: true });
});

// The login page can be opened while signed out. Never cache session state.
router.get('/session', (req, res) => {
  const admin = verifyAdminToken(req.cookies?.jb_admin);
  res.set('Cache-Control', 'no-store').json({ admin });
});

// GET /api/admin/me
router.get('/me', requireAdmin, (req, res) => {
  res.json({ admin: req.admin });
});

// GET /api/admin/overview - Real KPIs, recent applications, and live analytics
router.get('/overview', requireAdmin, (_req, res) => {
  const applicants = getApplicants().slice().sort((a, b) => {
    const tB = new Date(b.created_at || b.submittedAt || 0).getTime();
    const tA = new Date(a.created_at || a.submittedAt || 0).getTime();
    return tB - tA;
  });
  const jobs = getJobs();

  const totalApplications = applicants.length;
  const newApplications = applicants.filter((a) => getNormalizedStatus(a.status) === 'New').length;
  const underReview = applicants.filter((a) => getNormalizedStatus(a.status) === 'Under Review').length;
  const shortlisted = applicants.filter((a) => getNormalizedStatus(a.status) === 'Shortlisted').length;
  const interview = applicants.filter((a) => getNormalizedStatus(a.status) === 'Interview').length;
  const hired = applicants.filter((a) => getNormalizedStatus(a.status) === 'Hired').length;
  const rejected = applicants.filter((a) => getNormalizedStatus(a.status) === 'Rejected').length;
  const activeJobs = jobs.filter((j) => j.status === 'Active').length;

  const jobCategories = Array.from(new Set(jobs.map((j) => j.category).filter(Boolean)));
  const categoryBreakdown = jobCategories
    .map((category) => {
      const categoryJobIds = new Set(jobs.filter((j) => j.category === category).map((j) => j.id));
      const jobCount = categoryJobIds.size;
      const applicantCount = applicants.filter((a) => categoryJobIds.has(a.job_id || a.jobId)).length;
      return { category, jobCount, applicantCount };
    })
    .sort((a, b) => b.applicantCount - a.applicantCount);

  const jobPerformance = jobs
    .map((job) => {
      const jobApps = applicants.filter((a) => (a.job_id || a.jobId) === job.id);
      return {
        id: job.id,
        title: job.title,
        company: job.company,
        category: job.category,
        status: job.status,
        totalApplicants: jobApps.length,
        shortlistedCount: jobApps.filter((a) => {
          const st = getNormalizedStatus(a.status);
          return st === 'Shortlisted' || st === 'Interview' || st === 'Hired';
        }).length,
      };
    })
    .sort((a, b) => b.totalApplicants - a.totalApplicants)
    .slice(0, 6);

  const monthlyTrends = buildMonthlyTrends(applicants);

  res.json({
    kpis: {
      totalApplications,
      totalApplicants: totalApplications,
      newApplications,
      underReview,
      shortlisted,
      interview,
      hired,
      selected: hired,
      rejected,
      activeJobs,
      totalJobs: jobs.length,
    },
    recentApplicants: applicants.slice(0, 5).map(serializeApplication),
    analytics: {
      categoryBreakdown,
      jobPerformance,
      monthlyTrends,
      conversionRates: {
        shortlistRate: totalApplications
          ? Math.round(((shortlisted + interview + hired) / totalApplications) * 100)
          : 0,
        selectionRate: totalApplications ? Math.round((hired / totalApplications) * 100) : 0,
        rejectionRate: totalApplications ? Math.round((rejected / totalApplications) * 100) : 0,
      },
    },
  });
});

// GET /api/admin/applications (& legacy alias /api/admin/applicants)
router.get('/applications', requireAdmin, (req, res) => {
  res.json(queryApplications(req.query));
});

router.get('/applicants', requireAdmin, (req, res) => {
  res.json(queryApplications(req.query));
});

// CSV export
function handleExportCsv(_req, res) {
  const applicants = getApplicants();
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
    escapeCsv(getNormalizedStatus(a.status)),
    escapeCsv((a.skills || []).join('; ')),
    escapeCsv(a.created_at || a.submittedAt),
  ]);
  const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="jb-talent-applicants-report.csv"');
  res.send(csv);
}

router.get('/applications/export', requireAdmin, handleExportCsv);
router.get('/applicants/export', requireAdmin, handleExportCsv);

// GET /api/admin/applications/:id (& legacy alias)
function handleGetApplicationById(req, res) {
  const applicant = getApplicantById(req.params.id);
  if (!applicant) {
    return res.status(404).json({ error: 'Application record not found.' });
  }
  return res.json({
    application: serializeApplication(applicant),
    applicant: serializeApplication(applicant),
  });
}

router.get('/applications/:id', requireAdmin, handleGetApplicationById);
router.get('/applicants/:id', requireAdmin, handleGetApplicationById);

// PATCH /api/admin/applications/:id/status (& legacy alias)
function handleUpdateStatus(req, res) {
  const { status, notes } = req.body || {};
  if (!VALID_STATUSES.has(status)) {
    return res.status(400).json({
      error: `Invalid status. Must be one of: ${APPLICATION_STATUSES.join(', ')}.`,
    });
  }
  const updated = updateApplicantStatus(req.params.id, status, notes);
  if (!updated) {
    return res.status(404).json({ error: 'Application record not found.' });
  }
  const serialized = serializeApplication(updated);
  return res.json({ application: serialized, applicant: serialized });
}

router.patch('/applications/:id/status', requireAdmin, handleUpdateStatus);
router.patch('/applicants/:id/status', requireAdmin, handleUpdateStatus);

// GET /api/admin/applications/:id/cv (& legacy alias /resume)
function handleDownloadCv(req, res) {
  const applicant = getApplicantById(req.params.id);
  if (!applicant) {
    return res.status(404).json({ error: 'Application record not found.' });
  }

  const baseName = (applicant.full_name || applicant.fullName || 'Candidate').replace(/\s+/g, '_');
  const rawName = applicant.cv_filename || applicant.resumeOriginalName || `${baseName}_CV.pdf`;
  const downloadName = path.basename(rawName).replace(/["\r\n]/g, '');

  const storedFile = applicant.cv_path || applicant.resumeStoredName;
  if (storedFile) {
    const uploadsDir = getUploadsDir();
    const resolvedPath = path.resolve(uploadsDir, path.basename(storedFile));
    if (
      resolvedPath.startsWith(uploadsDir + path.sep) &&
      fs.existsSync(resolvedPath)
    ) {
      return res.download(resolvedPath, downloadName);
    }
    return res.status(404).json({ error: 'Uploaded CV file is missing on server storage.' });
  }

  // Fallback for legacy pre-upload records preserved without stored binary
  const pdfBuffer = generateApplicantResumePdf(serializeApplication(applicant));
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="${downloadName.toLowerCase().endsWith('.pdf') ? downloadName : `${downloadName}.pdf`}"`,
  );
  return res.send(pdfBuffer);
}

router.get('/applications/:id/cv', requireAdmin, handleDownloadCv);
router.get('/applicants/:id/resume', requireAdmin, handleDownloadCv);

// GET /api/admin/jobs - All vacancies with applicant counts
router.get('/jobs', requireAdmin, (_req, res) => {
  const applicants = getApplicants();
  const jobs = getJobs().map((job) => ({
    ...job,
    applicantCount: applicants.filter((a) => (a.job_id || a.jobId) === job.id).length,
  }));
  res.json({ jobs, categories: JOB_CATEGORIES, types: JOB_TYPES });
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
  };
}

// POST /api/admin/jobs
router.post('/jobs', requireAdmin, (req, res) => {
  const payload = sanitizeJobPayload(req.body);
  if (!payload.title || !payload.company || !payload.location || !payload.description) {
    return res.status(400).json({ error: 'Job title, company, location, and description are required.' });
  }
  if (!payload.summary) {
    payload.summary = payload.description.slice(0, 145) + (payload.description.length > 145 ? '...' : '');
  }
  const created = createJob(payload);
  res.status(201).json({ job: created });
});

// PUT /api/admin/jobs/:id
router.put('/jobs/:id', requireAdmin, (req, res) => {
  const existing = getJobById(req.params.id);
  if (!existing) {
    return res.status(404).json({ error: 'Job vacancy not found.' });
  }
  const payload = sanitizeJobPayload({ ...existing, ...req.body });
  if (!payload.title || !payload.company || !payload.location || !payload.description) {
    return res.status(400).json({ error: 'Job title, company, location, and description are required.' });
  }
  const updated = updateJob(req.params.id, payload);
  res.json({ job: updated });
});

// DELETE /api/admin/jobs/:id
router.delete('/jobs/:id', requireAdmin, (req, res) => {
  const removed = deleteJob(req.params.id);
  if (!removed) {
    return res.status(404).json({ error: 'Job vacancy not found.' });
  }
  res.json({ success: true, message: 'Job vacancy deleted.' });
});

export default router;
