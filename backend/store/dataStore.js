import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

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

function ensureDirectories() {
  const dataDir = path.dirname(getDbFilePath());
  const uploadsDir = getUploadsDir();
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
  if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
  }
}

function createEmptyStore() {
  return { jobs: [], applicants: [] };
}

function loadStore() {
  ensureDirectories();
  const dbFile = getDbFilePath();
  if (!fs.existsSync(dbFile)) {
    const initial = createEmptyStore();
    fs.writeFileSync(dbFile, JSON.stringify(initial, null, 2) + '\n', 'utf8');
    return initial;
  }
  const raw = fs.readFileSync(dbFile, 'utf8');
  const parsed = JSON.parse(raw);
  return {
    jobs: Array.isArray(parsed.jobs) ? parsed.jobs : [],
    applicants: Array.isArray(parsed.applicants) ? parsed.applicants : [],
  };
}

let state = loadStore();

export function reloadStore() {
  state = loadStore();
  return state;
}

function saveStore() {
  ensureDirectories();
  fs.writeFileSync(getDbFilePath(), JSON.stringify(state, null, 2) + '\n', 'utf8');
}

export function getJobs() {
  return state.jobs;
}

export function getJobById(id) {
  return state.jobs.find((job) => job.id === id) || null;
}

export function createJob(jobData) {
  const now = new Date().toISOString();
  const newJob = {
    id: `job-${crypto.randomUUID().slice(0, 8)}`,
    postedAt: now,
    created_at: now,
    updated_at: now,
    featured: false,
    urgent: false,
    status: 'Active',
    responsibilities: [],
    requirements: [],
    skills: [],
    ...jobData,
  };
  state.jobs.unshift(newJob);
  saveStore();
  return newJob;
}

export function updateJob(id, updates) {
  const index = state.jobs.findIndex((job) => job.id === id);
  if (index === -1) return null;
  state.jobs[index] = {
    ...state.jobs[index],
    ...updates,
    id: state.jobs[index].id,
    updated_at: new Date().toISOString(),
  };
  saveStore();
  return state.jobs[index];
}

export function deleteJob(id) {
  const index = state.jobs.findIndex((job) => job.id === id);
  if (index === -1) return false;
  state.jobs.splice(index, 1);
  saveStore();
  return true;
}

export function getApplicants() {
  return state.applicants;
}

export function getApplicantById(id) {
  return state.applicants.find((app) => app.id === id) || null;
}

function generateUniqueReference() {
  const year = new Date().getUTCFullYear();
  const existingRefs = new Set(
    state.applicants.map((a) => a.application_reference || a.referenceCode).filter(Boolean),
  );
  let ref = '';
  do {
    const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();
    ref = `JBT-${year}-${suffix}`;
  } while (existingRefs.has(ref));
  return ref;
}

export function createApplicant(applicantData) {
  const now = new Date().toISOString();
  const applicationReference = generateUniqueReference();
  const newApplicant = {
    id: `app-${crypto.randomUUID().slice(0, 8)}`,
    application_reference: applicationReference,
    referenceCode: applicationReference,
    status: 'New',
    notes: '',
    created_at: now,
    updated_at: now,
    submittedAt: now,
    ...applicantData,
  };
  state.applicants.unshift(newApplicant);
  saveStore();
  return newApplicant;
}

export function updateApplicantStatus(id, status, notes) {
  const index = state.applicants.findIndex((app) => app.id === id);
  if (index === -1) return null;
  state.applicants[index] = {
    ...state.applicants[index],
    status,
    ...(notes !== undefined ? { notes: String(notes) } : {}),
    updated_at: new Date().toISOString(),
  };
  saveStore();
  return state.applicants[index];
}

export function updateApplicant(id, patch) {
  const index = state.applicants.findIndex((app) => app.id === id);
  if (index === -1) return null;
  state.applicants[index] = { ...state.applicants[index], ...patch, updated_at: new Date().toISOString() };
  saveStore();
  return state.applicants[index];
}
