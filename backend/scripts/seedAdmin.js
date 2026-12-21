import bcrypt from 'bcryptjs';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

function setEnvValue(content, key, value) {
  const line = `${key}=${value}`;
  const pattern = new RegExp(`^${key}=.*$`, 'm');
  return pattern.test(content) ? content.replace(pattern, line) : `${content}${content && !content.endsWith('\n') ? '\n' : ''}${line}\n`;
}

async function main() {
  const password = process.argv[2];
  const email = process.argv[3];
  if (!password || !email) {
    console.error('Usage: node scripts/seedAdmin.js <password> <email>');
    process.exit(1);
  }

  const hash = await bcrypt.hash(password, 12);
  const scriptDir = path.dirname(fileURLToPath(import.meta.url));
  const envPath = path.resolve(scriptDir, '../.env');
  const existing = fs.existsSync(envPath) ? fs.readFileSync(envPath, 'utf8') : '';

  let updated = setEnvValue(existing, 'ADMIN_EMAIL', email);
  updated = setEnvValue(updated, 'ADMIN_PASSWORD_HASH', hash);
  updated = updated.replace(/^ADMIN_PASSWORD=.*(?:\r?\n|$)/m, '');
  fs.writeFileSync(envPath, updated);
  console.log('Admin credentials written to backend/.env.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
