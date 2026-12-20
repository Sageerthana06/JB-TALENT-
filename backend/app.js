import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cors from 'cors';
import express from 'express';
import cookieParser from 'cookie-parser';
import adminRouter from './routes/admin.js';
import applicationsRouter from './routes/applications.js';
import jobsRouter from './routes/jobs.js';
import { loadEnvFiles } from './utils/env.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export function createApp({ serveClientDist = true } = {}) {
  loadEnvFiles();
  const app = express();

  app.disable('x-powered-by');
  app.use(cors({ origin: true, credentials: true }));
  app.use(cookieParser());
  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true }));

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'JB TALENT Recruitment API',
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/jobs', jobsRouter);
  app.use('/api/applications', applicationsRouter);
  app.use('/api/admin', adminRouter);

  app.use('/api/*', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  if (serveClientDist) {
    const clientDist = path.resolve(__dirname, '../frontend/dist');
    if (fs.existsSync(clientDist)) {
      app.use(express.static(clientDist, { redirect: false }));
      app.get('*', (req, res, next) => {
        if (req.path.startsWith('/api/')) return next();
        res.sendFile(path.join(clientDist, 'portal.html'));
      });
    }
  }

  // Global error handler (including Multer upload and JSON parse validation errors)
  app.use((err, _req, res, _next) => {
    if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
      return res.status(400).json({ error: 'Malformed JSON request payload.' });
    }
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ error: 'CV exceeds the 5 MB maximum upload limit.' });
    }
    const statusCode = err.status || 400;
    return res.status(statusCode).json({
      error: statusCode >= 500 ? 'An unexpected server error occurred.' : err.message || 'Invalid request.',
    });
  });

  return app;
}
