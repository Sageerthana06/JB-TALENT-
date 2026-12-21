import bcrypt from 'bcryptjs';
import { createHash, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { loadEnvFiles, normalizeEnvValue } from '../utils/env.js';

const TTL_SECONDS = 8 * 60 * 60;
const ISSUER = 'jb-talent-api';
const AUDIENCE = 'jb-talent-admin';
const ROLE = 'superadmin';
const sessions = new Map();

export const adminCookie = { httpOnly: true, secure: true, sameSite: 'lax', path: '/' };
export const sessionLifetimeMs = TTL_SECONDS * 1000;

// Only sessions issued by this process are live. A restart invalidates all cookies.
setInterval(() => {
  const now = Date.now();
  for (const [id, session] of sessions) {
    if (session.expiresAt <= now) sessions.delete(id);
  }
}, 60_000).unref();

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

export async function verifyCredentials(email, password, cfg) {
  const matches = await bcrypt.compare(password, cfg.passwordHash);
  return matches && normalizeAdminEmail(email) === cfg.email;
}

function profile(email) {
  return { email, name: 'JB Talent Executive Admin', role: ROLE };
}

export function createAdminSession(cfg) {
  const id = randomUUID();
  const iat = Math.floor(Date.now() / 1000);
  const token = jwt.sign({ email: cfg.email, role: ROLE, iat }, cfg.secret, {
    algorithm: 'HS256', issuer: ISSUER, audience: AUDIENCE, subject: cfg.email,
    jwtid: id, expiresIn: TTL_SECONDS,
  });
  const csrfToken = randomBytes(32).toString('base64url');
  // Bound the number of active sessions for the single configured administrator.
  if (sessions.size >= 64) sessions.delete(sessions.keys().next().value);
  sessions.set(id, { csrfToken, expiresAt: (iat + TTL_SECONDS) * 1000, passwordHash: cfg.passwordHash });
  return { token, csrfToken, admin: profile(cfg.email) };
}

export function revokeAdminSession(id) {
  sessions.delete(id);
}

export function verifyAdminToken(token) {
  if (typeof token !== 'string' || !token) return null;
  try {
    const cfg = validateServerConfig();
    const claims = jwt.verify(token, cfg.secret, {
      algorithms: ['HS256'], issuer: ISSUER, audience: AUDIENCE, subject: cfg.email,
      maxAge: TTL_SECONDS,
    });
    if (claims.role !== ROLE || claims.email !== cfg.email || claims.aud !== AUDIENCE ||
        typeof claims.jti !== 'string' || !Number.isSafeInteger(claims.iat) ||
        !Number.isSafeInteger(claims.exp) || claims.iat > Math.floor(Date.now() / 1000) ||
        claims.exp - claims.iat !== TTL_SECONDS) return null;
    const session = sessions.get(claims.jti);
    if (!session || session.expiresAt !== claims.exp * 1000 ||
        session.expiresAt <= Date.now() || session.passwordHash !== cfg.passwordHash) return null;
    return { id: claims.jti, csrfToken: session.csrfToken, admin: profile(cfg.email) };
  } catch {
    return null;
  }
}

export function requireAdmin(req, res, next) {
  const session = verifyAdminToken(req.cookies?.jb_admin);
  if (!session) return res.status(401).json({ error: 'A valid administrator session is required.' });
  if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    const proof = req.get('X-CSRF-Token') || '';
    if (!/^[A-Za-z0-9_-]{43}$/.test(proof) ||
        !timingSafeEqual(Buffer.from(proof), Buffer.from(session.csrfToken))) {
      return res.status(403).json({ error: 'Invalid CSRF token. Refresh the page and try again.' });
    }
  }
  req.admin = session.admin;
  // The verified JWT subject is the normalized account email. Keep a stable,
  // pseudonymous actor across logins without copying it into each history row.
  req.adminId = createHash('sha256').update(session.admin.email).digest('hex');
  req.adminSessionId = session.id;
  next();
}
