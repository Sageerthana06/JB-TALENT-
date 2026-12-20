import { createConnection } from 'node:net';
import { getServerPort, reportPortInUse } from '../utils/serverPort.js';

// Check before launching --watch, which stays alive even if its child fails to bind.
const port = getServerPort();
const socket = createConnection({ host: 'localhost', port });
socket.once('connect', () => {
  socket.destroy();
  reportPortInUse(port);
});
socket.once('error', (error) => {
  if (error.code !== 'ECONNREFUSED') throw error;
});
