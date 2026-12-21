import { startServer } from './app.js';

// Start when loaded directly (node index.js) or via CommonJS require() by Hostinger lsnode.js.
startServer().catch((err) => {
  console.error(err);
});
