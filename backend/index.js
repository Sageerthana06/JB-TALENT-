import { pathToFileURL } from 'node:url';
import { createApp } from './app.js';
import { validateServerConfig } from './middleware/auth.js';
import { getServerPort, reportPortInUse } from './utils/serverPort.js';

// Only the entry point owns the listener. Importing this module must not start a server.
const isMain = import.meta.main ?? (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href);
if (isMain) {
  const port = getServerPort();
  validateServerConfig();

  try {
    const { assertDatabaseReady } = await import('./db.js');
    await assertDatabaseReady();
  } catch {
    console.error('Database not ready. Check connectivity, the application schema migration and role grants.');
    process.exit(1);
  }

  const app = createApp();
  const server = app.listen(port, () => {
    console.log(`JB TALENT Express server running at http://localhost:${port}`);
  });
  server.on('error', (error) => {
    if (error.code !== 'EADDRINUSE') throw error;
    reportPortInUse(port);
  });
}
