import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_ENV_PATH = path.resolve(__dirname, '../../.env');
const SERVER_ENV_PATH = path.resolve(__dirname, '../.env');

const loadedEnvValues = new Map();
const fileSignatures = new Map();

function stripOptionalQuotes(value) {
  const str = String(value ?? '');
  if (
    (str.startsWith('"') && str.endsWith('"') && str.length >= 2) ||
    (str.startsWith("'") && str.endsWith("'") && str.length >= 2)
  ) {
    return str.slice(1, -1);
  }
  return str;
}

function parseEnvContent(content) {
  const parsed = {};
  const lines = String(content || '').split(/\r?\n/);

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;

    const line = trimmed.startsWith('export ') ? trimmed.slice(7).trim() : trimmed;
    const eqIdx = line.indexOf('=');
    if (eqIdx <= 0) continue;

    const key = line.slice(0, eqIdx).trim();
    let val = line.slice(eqIdx + 1).trim();

    if (
      (val.startsWith('"') && val.endsWith('"') && val.length >= 2) ||
      (val.startsWith("'") && val.endsWith("'") && val.length >= 2)
    ) {
      val = val.slice(1, -1);
    } else {
      const commentIdx = val.indexOf(' #');
      if (commentIdx !== -1) {
        val = val.slice(0, commentIdx).trim();
      }
    }

    if (key) {
      parsed[key] = val;
    }
  }

  return parsed;
}

function getEnvCandidates() {
  if (process.env.JB_ENV_FILES) {
    return process.env.JB_ENV_FILES.split(path.delimiter)
      .map((p) => p.trim())
      .filter(Boolean)
      .map((p) => path.resolve(p));
  }
  return [ROOT_ENV_PATH, SERVER_ENV_PATH];
}

export function loadEnvFiles() {
  const paths = getEnvCandidates();
  let changed = false;

  for (const envPath of paths) {
    const sig = fs.existsSync(envPath) ? String(fs.statSync(envPath).mtimeMs) : 'missing';
    if (fileSignatures.get(envPath) !== sig) {
      changed = true;
      break;
    }
  }

  // Also detect if candidate list itself changed (e.g. test overriding JB_ENV_FILES)
  const pathsKey = paths.join('|');
  if (fileSignatures.get('__paths__') !== pathsKey) {
    changed = true;
  }

  if (!changed) return;

  // Clear previously .env-managed keys that were not modified externally in process.env
  for (const [key, prevVal] of loadedEnvValues.entries()) {
    if (process.env[key] === prevVal) {
      delete process.env[key];
    }
  }
  loadedEnvValues.clear();
  fileSignatures.clear();
  fileSignatures.set('__paths__', pathsKey);

  const merged = {};
  for (const envPath of paths) {
    if (fs.existsSync(envPath)) {
      const stat = fs.statSync(envPath);
      fileSignatures.set(envPath, String(stat.mtimeMs));
      const content = fs.readFileSync(envPath, 'utf8');
      Object.assign(merged, parseEnvContent(content));
    } else {
      fileSignatures.set(envPath, 'missing');
    }
  }

  for (const [key, val] of Object.entries(merged)) {
    // Preserve explicit process/CLI/test environment overrides
    if (process.env[key] === undefined) {
      process.env[key] = val;
      loadedEnvValues.set(key, val);
    }
  }
}

export function normalizeEnvValue(val) {
  return stripOptionalQuotes(String(val ?? '').replace(/\r/g, ''));
}
