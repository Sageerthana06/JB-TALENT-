import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Router } from 'express';
import multer from 'multer';
import { createApplicant, getJobById, getUploadsDir, updateApplicant, VacancyUnavailableError } from '../store/dataStore.js';
import { pool } from '../db.js';
import { createCvStorage, runCvApplicationWorkflow } from '../storage/cvStorage.js';
import { acceptsCvMetadata, hasValidCvContent, MAX_CV_BYTES } from '../storage/cvValidation.js';

const router = Router();
const cvStorage = createCvStorage();
const cloudinaryTempDir = path.join(os.tmpdir(), 'jb-talent-cv-temp');

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    const uploadsDir = cvStorage.provider === 'cloudinary' ? cloudinaryTempDir : getUploadsDir();
    if (!fs.existsSync(uploadsDir)) {
      fs.mkdirSync(uploadsDir, { recursive: true });
    }
    cb(null, uploadsDir);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    cb(null, `cv-${crypto.randomUUID()}${ext}`);
  },
});

const upload = multer({
  storage,
  // Multer 2.5 includes the exact size boundary.
  limits: { fileSize: MAX_CV_BYTES, files: 1, fields: 64, fieldSize: 64 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!acceptsCvMetadata(file)) {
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
    return ['http:', 'https:'].includes(parsed.protocol) && !parsed.username && !parsed.password
      && /(^|\.)linkedin\.com$/i.test(parsed.hostname);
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
  const { id, application_reference, full_name, position, status, cv_filename, cv_size } = record;
  return { id, application_reference, referenceCode: application_reference, full_name, position, status, cv_filename, cv_size };
}

const handleCvUpload = upload.fields([
  { name: 'resume', maxCount: 1 },
  { name: 'cv', maxCount: 1 },
]);

// POST /api/applications - Public candidate application submission
router.post('/', handleCvUpload, async (req, res) => {
  const uploadedFile = req.files?.resume?.[0] || req.files?.cv?.[0] || null;
  const body = req.body || {};

  try {
    if (uploadedFile && !(await hasValidCvContent(uploadedFile))) {
      removeUploadedFile(uploadedFile);
      const message = 'Upload a valid, unencrypted PDF, DOC or DOCX that matches its file extension.';
      return res.status(400).json({ error: message, errors: { resume: message } });
    }
    const jobId = body.jobId ?? '';
    if (typeof jobId !== 'string' || jobId !== sanitizeText(jobId, 80)) {
      removeUploadedFile(uploadedFile);
      return res.status(400).json({ error: 'Invalid vacancy ID.' });
    }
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

    const specific = jobId && jobId !== 'general';
    const activeJob = specific ? await getJobById(jobId, { openOnly: true }) : null;
    if (specific && !activeJob) throw new VacancyUnavailableError();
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
      errors.resume = 'Please upload your CV (PDF, DOC or DOCX, up to 5 MB).';
    }

    if (Object.keys(errors).length > 0) {
      removeUploadedFile(uploadedFile);
      return res.status(400).json({ error: 'Please correct the highlighted fields.', errors });
    }

    const cvFilename = sanitizeOriginalFilename(uploadedFile.originalname);
    const address = sanitizeText(body.address, 250) || `${city}, ${country}`;
    const experience = sanitizeText(body.experience, 2000) || `${currentJobTitle} (${expNum} years experience)`;

    const createdWithCvUrl = await runCvApplicationWorkflow({
      storage: cvStorage,
      uploadedFile,
      applicantPayload: {
        job_id: activeJob?.id ?? null,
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
        cv_size: uploadedFile.size,
        resumeOriginalName: cvFilename,
        resumeSize: uploadedFile.size,
        cover_letter: coverLetter,
        privacy_consent: privacyConsent,
        skills: parsedSkills,
      },
      createApplicant,
      updateApplicant,
      deleteIncompleteApplication: async (id) => {
        await pool.query('DELETE FROM applications WHERE id = $1', [id]);
      },
      removeLocalFile: removeUploadedFile,
    });
    res.set('Cache-Control', 'no-store');
    return res.status(201).json({
      message: 'Application submitted successfully.',
      application: sanitizePublicApplication(createdWithCvUrl),
    });
  } catch (error) {
    removeUploadedFile(uploadedFile);
    if (error instanceof VacancyUnavailableError) {
      return res.status(409).json({ error: 'This vacancy is no longer available.' });
    }
    return res.status(500).json({ error: 'Unable to submit application. Please try again.' });
  }
});

export default router;
