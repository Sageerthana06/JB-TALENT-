import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

const processes = [];

function startService(name, cwd, command, args) {
  const isWin = process.platform === 'win32';
  const child = spawn(command, args, {
    cwd,
    stdio: 'inherit',
    shell: isWin,
    env: { ...process.env, FORCE_COLOR: '1' },
  });

  child.on('exit', (code) => {
    if (code !== null && code !== 0) {
      console.error(`[${name}] exited with code ${code}`);
    }
  });

  processes.push(child);
  return child;
}

console.log('Starting JB TALENT full-stack development environment...');
startService('backend', path.join(rootDir, 'backend'), 'npm', ['run', 'dev']);
startService('frontend', path.join(rootDir, 'frontend'), 'npm', ['run', 'dev']);

function shutdown() {
  for (const proc of processes) {
    if (!proc.killed) {
      proc.kill();
    }
  }
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
