import pg from 'pg';
import { loadEnvFiles } from './utils/env.js';

loadEnvFiles();

const isTestMode = process.env.NODE_ENV === 'test';
const databaseUrl = isTestMode ? process.env.TEST_DATABASE_URL : process.env.DATABASE_URL;
const DEFAULT_TEST_HOSTS = new Set(['localhost', '127.0.0.1', '::1']);

function normalizeHostname(hostname) {
  const normalized = String(hostname || '').trim().toLowerCase();
  return normalized.startsWith('[') && normalized.endsWith(']')
    ? normalized.slice(1, -1)
    : normalized;
}

function getTestAllowedHosts() {
  // Optional comma-separated dedicated test hosts; defaults intentionally remain local-only.
  if (!process.env.TEST_DATABASE_ALLOWED_HOSTS) return DEFAULT_TEST_HOSTS;
  return new Set(
    process.env.TEST_DATABASE_ALLOWED_HOSTS
      .split(',')
      .map(normalizeHostname)
      .filter(Boolean),
  );
}

function parseDatabaseUrl(value, label) {
  if (!value) throw new Error(`${label} is required.`);

  let parsed;
  try {
    parsed = new URL(value);
  } catch {
    throw new Error(`${label} must be a valid PostgreSQL URL.`);
  }

  if (!['postgres:', 'postgresql:'].includes(parsed.protocol)) {
    throw new Error(`${label} must use postgres or postgresql protocol.`);
  }
  if (!parsed.hostname) {
    throw new Error(`${label} must specify a database host.`);
  }
  return parsed;
}

function validateTestDatabaseUrl(value) {
  const parsed = parseDatabaseUrl(value, 'TEST_DATABASE_URL');
  const hostname = normalizeHostname(parsed.hostname);
  const databaseName = decodeURIComponent(parsed.pathname.replace(/^\/+/, '')).toLowerCase();

  if (!databaseName || !/(^|[_-])test($|[_-])|_test|testdb/i.test(databaseName)) {
    throw new Error('TEST_DATABASE_URL must point to a dedicated test database.');
  }
  if (hostname.includes('neon.tech') || hostname.includes('neon.com')) {
    throw new Error('Neon database URLs are not allowed for test configuration.');
  }
  if (!getTestAllowedHosts().has(hostname)) {
    throw new Error('TEST_DATABASE_URL host is not in the test database allowlist.');
  }
  if (process.env.DATABASE_URL && value === process.env.DATABASE_URL) {
    throw new Error('TEST_DATABASE_URL must be separate from DATABASE_URL.');
  }
  if (process.env.DATABASE_URL) {
    try {
      const productionUrl = new URL(process.env.DATABASE_URL);
      const sameTarget =
        normalizeHostname(productionUrl.hostname) === hostname
        && productionUrl.port === parsed.port
        && decodeURIComponent(productionUrl.pathname).toLowerCase()
          === decodeURIComponent(parsed.pathname).toLowerCase();
      if (sameTarget) {
        throw new Error('TEST_DATABASE_URL must not target the production database.');
      }
    } catch (error) {
      if (error?.message === 'TEST_DATABASE_URL must not target the production database.') throw error;
    }
  }
  return parsed;
}

let poolInstance = null;
let databaseConfigError = null;

if (isTestMode) {
  validateTestDatabaseUrl(databaseUrl);
  poolInstance = new pg.Pool({
    connectionString: databaseUrl,
    connectionTimeoutMillis: 5000,
    ssl: false,
  });
} else {
  try {
    const parsedUrl = parseDatabaseUrl(databaseUrl, 'DATABASE_URL');
    const poolHostname = normalizeHostname(parsedUrl.hostname);
    const usesVerifiedTls = !DEFAULT_TEST_HOSTS.has(poolHostname);
    poolInstance = new pg.Pool({
      connectionString: databaseUrl,
      connectionTimeoutMillis: 12000,
      ssl: usesVerifiedTls ? { rejectUnauthorized: true } : false,
    });
  } catch (error) {
    databaseConfigError = error;
    console.warn(`[db] WARNING: ${error.message} Database-backed endpoints will remain unavailable until configured.`);
  }
}

export const pool = poolInstance || {
  async query() {
    throw databaseConfigError || new Error('Database is not configured.');
  },
  async connect() {
    throw databaseConfigError || new Error('Database is not configured.');
  },
  async end() {},
  on() {},
};

// A lost idle connection should let the next probe reconnect or return 503.
if (poolInstance) {
  poolInstance.on('error', () => console.error('An idle PostgreSQL connection was lost.'));
}

export async function assertDatabaseReady() {
  // This is the read-only postflight check installed by schema.sql. Never run
  // migrations on startup or from a probe. An absent contract is also unready.
  const result = await pool.query({
    text: 'SELECT jb_assert_schema_v1() AS ready',
    query_timeout: 8000,
  });
  if (result.rows[0]?.ready !== true) throw new Error('Database schema is not ready.');
}

let poolClosed = false;
let poolClosing = null;

export async function closeDatabasePool() {
  if (!poolInstance || poolClosed) return;
  if (poolClosing) return poolClosing;
  poolClosing = poolInstance.end()
    .then(() => {
      poolClosed = true;
    })
    .catch((error) => {
      poolClosing = null;
      throw error;
    });
  return poolClosing;
}
