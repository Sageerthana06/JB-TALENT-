import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { Router } from 'express';
import multer from 'multer';
import { createApplicant, getJobById, getUploadsDir, updateApplicant } from '../store/dataStore.js';

const router = Router();

const ALLOWED_EXTENSIONS = new Set(['.pdf', '.doc', '.docx']);
const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/octet-stream',
]);

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    const uploadsDir = getUploadsDir();
    if (!fs.existsSync(uploadsDir)) {
      fs.mkdirSync(uploadsDir, { recursive: true });
    }
    cb(null, uploadsDir);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const safeExt = ALLOWED_EXTENSIONS.has(ext) ? ext : '.pdf';
    cb(null, `cv-${crypto.randomUUID()}${safeExt}`);
  },
});

const upload = multer({
  storage,
  // Multer triggers LIMIT_FILE_SIZE at the threshold, including equality.
  limits: { fileSize: 5 * 1024 * 1024 + 1, files: 1 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const mime = String(file.mimetype || '').toLowerCase();
    if (!ALLOWED_EXTENSIONS.has(ext) || (mime && !ALLOWED_MIME_TYPES.has(mime))) {
      const err = new Error('Only PDF, DOC and DOCX resume files are accepted.');
      err.status = 400;
      return cb(err);
    }
    cb(null, true);
  },
});

function sanitizeText(value = '', maxLength = 2000) {
  return String(value ?? '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim()
    .slice(0, maxLength);
}

function sanitizeOriginalFilename(name = '') {
  return path.basename(String(name || 'CV.pdf')).replace(/[\r\n"<>|:*?\\/]/g, '_').slice(0, 200);
}

function isValidLinkedinUrl(url) {
  if (!url) return true;
  try {
    const parsed = new URL(url);
    return ['http:', 'https:'].includes(parsed.protocol) && parsed.hostname.toLowerCase().includes('linkedin.com');
  } catch {
    return false;
  }
}

function parseSkills(skills) {
  if (Array.isArray(skills)) {
    return Array.from(new Set(skills.map((s) => sanitizeText(s, 80)).filter(Boolean)));
  }
  if (typeof skills === 'string' && skills.trim()) {
    try {
      const parsed = JSON.parse(skills);
      if (Array.isArray(parsed)) {
        return Array.from(new Set(parsed.map((s) => sanitizeText(s, 80)).filter(Boolean)));
      }
    } catch {
      // Fallback to comma-separated list
    }
    return Array.from(
      new Set(
        skills
          .split(',')
          .map((s) => sanitizeText(s, 80))
          .filter(Boolean),
      ),
    );
  }
  return [];
}

function removeUploadedFile(file) {
  if (file?.path && fs.existsSync(file.path)) {
    try {
      fs.unlinkSync(file.path);
    } catch {
      // Ignore cleanup failure
    }
  }
}

function sanitizePublicApplication(record) {
  const { cv_path, resumeStoredName, ...safeRecord } = record;
  return safeRecord;
}

const handleCvUpload = upload.fields([
  { name: 'resume', maxCount: 1 },
  { name: 'cv', maxCount: 1 },
]);

// POST /api/applications - Public candidate application submission
router.post('/', handleCvUpload, (req, res) => {
  const uploadedFile = req.files?.resume?.[0] || req.files?.cv?.[0] || null;
  const body = req.body || {};

  const jobId = sanitizeText(body.jobId, 80);
  const fullName = sanitizeText(body.fullName, 160);
  const email = sanitizeText(body.email, 200).toLowerCase();
  const phone = sanitizeText(body.phone, 50);
  const country = sanitizeText(body.country, 120);
  const city = sanitizeText(body.city, 120);
  const preferredLocation = sanitizeText(body.preferredLocation, 160);
  const currentJobTitle = sanitizeText(body.currentJobTitle, 160);
  const education = sanitizeText(body.education, 200);
  const currentSalary = sanitizeText(body.currentSalary, 120);
  const expectedSalary = sanitizeText(body.expectedSalary, 120);
  const linkedinUrl = sanitizeText(body.linkedinUrl, 300);
  const coverLetter = sanitizeText(body.coverLetter, 5000);
  const rawExperienceYears = body.experienceYears;
  const parsedSkills = parseSkills(body.skills);

  const matchedJob = jobId && jobId !== 'general' ? getJobById(jobId) : null;
  const activeJob = matchedJob && matchedJob.status === 'Active' ? matchedJob : null;
  const position = activeJob ? activeJob.title : sanitizeText(body.position, 200);

  const consentValue = body.privacyConsent;
  const privacyConsent = consentValue === true || String(consentValue).toLowerCase() === 'true';

  const errors = {};
  if (!fullName || fullName.length < 2) errors.fullName = 'Full name is required.';
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.email = 'A valid email address is required.';
  }
  if (!phone || phone.replace(/[^\d+]/g, '').length < 7) {
    errors.phone = 'A valid Phone / WhatsApp number is required.';
  }
  if (!country) errors.country = 'Current country is required.';
  if (!city) errors.city = 'Current city is required.';
  if (!position) errors.position = 'Position applying for is required.';
  if (!preferredLocation) errors.preferredLocation = 'Preferred job location is required.';
  if (!currentJobTitle) errors.currentJobTitle = 'Current job title is required.';

  const expNum = Number(rawExperienceYears);
  if (
    rawExperienceYears === undefined ||
    rawExperienceYears === null ||
    String(rawExperienceYears).trim() === '' ||
    Number.isNaN(expNum) ||
    expNum < 0 ||
    expNum > 60
  ) {
    errors.experienceYears = 'Please provide valid years of experience (0–60).';
  }

  if (!education) errors.education = 'Highest education is required.';
  if (!expectedSalary) errors.expectedSalary = 'Expected salary is required.';
  if (linkedinUrl && !isValidLinkedinUrl(linkedinUrl)) {
    errors.linkedinUrl = 'Please enter a valid LinkedIn profile URL.';
  }
  if (!coverLetter || coverLetter.length < 20) {
    errors.coverLetter = 'Please provide a cover letter (at least 20 characters).';
  }
  if (!privacyConsent) {
    errors.privacyConsent = 'Privacy Policy consent is required.';
  }
  if (parsedSkills.length === 0) {
    errors.skills = 'Please provide at least one core skill.';
  }
  if (!uploadedFile) {
    errors.resume = 'Please upload your CV (PDF or DOC, up to 5 MB).';
  }

  if (Object.keys(errors).length > 0) {
    removeUploadedFile(uploadedFile);
    return res.status(400).json({ error: 'Please correct the highlighted fields.', errors });
  }

  const cvFilename = sanitizeOriginalFilename(uploadedFile.originalname);
  const address = sanitizeText(body.address, 250) || `${city}, ${country}`;
  const experience = sanitizeText(body.experience, 2000) || `${currentJobTitle} (${expNum} years experience)`;

  const created = createApplicant({
    job_id: activeJob ? activeJob.id : 'general',
    jobId: activeJob ? activeJob.id : 'general',
    position,
    jobTitle: position,
    full_name: fullName,
    fullName,
    email,
    phone,
    country,
    city,
    address,
    preferred_location: preferredLocation,
    current_job_title: currentJobTitle,
    experience_years: expNum,
    experience,
    education,
    education_history: sanitizeText(body.educationHistory, 10000),
    languages: sanitizeText(body.languages, 300),
    proficiencies: sanitizeText(body.proficiencies, 5000),
    current_salary: currentSalary,
    expected_salary: expectedSalary,
    linkedin_url: linkedinUrl,
    cv_filename: cvFilename,
    cv_path: uploadedFile.filename,
    cv_size: uploadedFile.size,
    resumeOriginalName: cvFilename,
    resumeStoredName: uploadedFile.filename,
    resumeSize: uploadedFile.size,
    cover_letter: coverLetter,
    privacy_consent: privacyConsent,
    skills: parsedSkills,
  });

  const createdWithCvUrl = updateApplicant(created.id, { cv_url: `/api/admin/applications/${created.id}/cv` }) || created;
  return res.status(201).json({
    message: 'Application submitted successfully.',
    application: sanitizePublicApplication(createdWithCvUrl),
  });
});

export default router;
