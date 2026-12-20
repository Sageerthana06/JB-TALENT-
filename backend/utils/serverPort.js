import { loadEnvFiles } from './env.js';

export function getServerPort() {
  loadEnvFiles();
  return Number(process.env.PORT) || 5000;
}

export function reportPortInUse(port) {
  console.error(
    `JB TALENT could not start because port ${port} is already in use. ` +
    `Check http://localhost:${port}/api/health and reuse the running backend if it is healthy.`,
  );
  process.exitCode = 1;
}
