import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { loadEnvFiles, normalizeEnvValue } from '../utils/env.js';

const TTL_SECONDS = 8 * 60 * 60;

export function normalizeAdminEmail(value) {
  return typeof value === 'string' ? value.trim().toLowerCase() : '';
}

function config() {
  loadEnvFiles();
  return {
    email: normalizeAdminEmail(normalizeEnvValue(process.env.ADMIN_EMAIL)),
    passwordHash: normalizeEnvValue(process.env.ADMIN_PASSWORD_HASH).trim(),
    secret: normalizeEnvValue(process.env.TOKEN_SECRET).trim(),
  };
}

export function validateServerConfig() {
  const { email, passwordHash, secret } = config();
  const placeholders = [
    'replace-with',
    'your-long-random-secret',
    'changeme',
    'placeholder',
  ];
  const normalizedSecret = secret.toLowerCase();
  if (!secret || secret.length < 32) {
    throw new Error('TOKEN_SECRET must be set and at least 32 characters long.');
  }
  if (placeholders.some((value) => normalizedSecret.includes(value))) {
    throw new Error('TOKEN_SECRET must not use a placeholder value.');
  }
  if (!email || !passwordHash) {
    throw new Error('ADMIN_EMAIL and ADMIN_PASSWORD_HASH must be configured.');
  }
  if (!/^\$2[aby]\$(0[4-9]|[12]\d|3[01])\$[./A-Za-z0-9]{53}$/.test(passwordHash)) {
    throw new Error('ADMIN_PASSWORD_HASH must be a bcrypt hash.');
  }
  return config();
}

export function isAdminConfigured() {
  const { email, passwordHash } = config();
  return Boolean(email && passwordHash);
}

export async function verifyCredentials(email, password) {
  const cfg = config();
  if (!cfg.email || !cfg.passwordHash || typeof password !== 'string' || !password) return false;
  // Fixed server-side diagnostics only. Never log submitted values or bcrypt errors.
  if (normalizeAdminEmail(email) !== cfg.email) {
    console.warn('[admin-login] Email does not match ADMIN_EMAIL.');
    return false;
  }
  try {
    const valid = await bcrypt.compare(password, cfg.passwordHash);
    if (!valid) console.warn('[admin-login] Password did not match the configured bcrypt hash.');
    return valid;
  } catch {
    console.error('[admin-login] bcrypt comparison failed. Check the administrator configuration.');
    return false;
  }
}

export function issueAdminToken(email) {
  const cfg = validateServerConfig();
  return jwt.sign({ email, role: 'superadmin' }, cfg.secret, { expiresIn: TTL_SECONDS });
}

export function verifyAdminToken(token) {
  if (!token) return null;
  try {
    return jwt.verify(token, validateServerConfig().secret);
  } catch {
    return null;
  }
}

export function requireAdmin(req, res, next) {
  const token = req.cookies?.jb_admin || req.headers.authorization?.replace(/^Bearer\s+/i, '') || '';
  const admin = verifyAdminToken(token);
  if (!admin) return res.status(401).json({ error: 'Unauthorized: valid administrator session required.' });
  req.admin = admin;
  next();
}
