import { pathToFileURL } from 'node:url';
import { startServer } from './app.js';

// Only the entry point owns the listener. Importing this module must not start a server.
const isMain = import.meta.main ?? (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href);
if (isMain) {
  await startServer();
}
