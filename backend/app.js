import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import express from 'express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { assertDatabaseReady } from './db.js';
import { validateServerConfig } from './middleware/auth.js';
import { configurePublicApi } from './middleware/publicApi.js';
import adminRouter from './routes/admin.js';
import applicationsRouter from './routes/applications.js';
import jobsRouter from './routes/jobs.js';
import { loadEnvFiles } from './utils/env.js';
import { getServerPort, reportPortInUse } from './utils/serverPort.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export function createApp({
  serveClientDist = true,
  clientDist = path.resolve(__dirname, '../frontend/dist'),
} = {}) {
  loadEnvFiles();
  const app = express();

  app.disable('x-powered-by');
  const production = process.env.NODE_ENV === 'production';
  app.use(helmet({
    contentSecurityPolicy: {
      directives: {
        baseUri: ["'none'"],
        frameAncestors: ["'none'"],
        connectSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'"],
        fontSrc: ["'self'", 'data:'],
        imgSrc: ["'self'", 'data:', 'blob:'],
        upgradeInsecureRequests: production ? [] : null,
      },
    },
    xFrameOptions: { action: 'deny' },
    strictTransportSecurity: production ? { maxAge: 31536000, includeSubDomains: false } : false,
  }));
  app.use((_req, res, next) => {
    res.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    next();
  });
  app.use('/api/admin', (_req, res, next) => {
    res.set('Cache-Control', 'private, no-store');
    next();
  });
  configurePublicApi(app);
  app.use(cookieParser());
  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true }));

  app.get('/api/health', async (_req, res) => {
    res.set('Cache-Control', 'no-store');
    try {
      await assertDatabaseReady();
    } catch {
      return res.status(503).json({ status: 'unavailable' });
    }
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
    if (fs.existsSync(clientDist)) {
      const indexHtmlPath = path.join(clientDist, 'index.html');
      const portalHtmlPath = path.join(clientDist, 'portal.html');
      const portalAssetsDir = path.join(clientDist, 'assets');
      const sendHtml = (filePath, res, next) => {
        if (!fs.existsSync(filePath)) return next();
        fs.readFile(filePath, 'utf8', (error, html) => {
          if (error) return next(error);
          return res.type('html').send(html);
        });
      };

      app.use('/portal/assets', express.static(portalAssetsDir, { redirect: false }));
      app.use('/portal', express.static(clientDist, { index: false, redirect: false }));
      app.use(express.static(clientDist, { redirect: false }));

      app.use((req, res, next) => {
        const isPortalAssetNamespace =
          req.path === '/portal/assets'
          || req.path.startsWith('/portal/assets/');
        const isPortalFileRequest =
          req.path.startsWith('/portal/')
          && path.extname(req.path) !== '';
        if (isPortalAssetNamespace || isPortalFileRequest) {
          return res.status(404).json({ error: 'Portal asset not found.' });
        }
        return next();
      });

      app.get(['/portal', '/portal/*'], (_req, res, next) => sendHtml(portalHtmlPath, res, next));

      app.get('*', (req, res, next) => {
        if (req.path === '/api' || req.path.startsWith('/api/') || path.extname(req.path) !== '') {
          return next();
        }
        return sendHtml(indexHtmlPath, res, next);
      });

      app.use((_req, res) => {
        return res.status(404).json({ error: 'Page not found.' });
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

/**
 * Starts the HTTP server without crashing if the database or admin credentials are not ready yet.
 */
export async function startServer() {
  const port = getServerPort();

  try {
    validateServerConfig();
  } catch (error) {
    console.warn(`[startup] WARNING: ${error.message} Admin API routes will remain unavailable until configured.`);
  }

  try {
    await assertDatabaseReady();
  } catch {
    console.warn(
      '[startup] WARNING: Database not ready. Check connectivity, the application schema migration and role grants. ' +
      'Continuing to serve frontend; /api/health will return 503 until PostgreSQL is ready.',
    );
  }

  const app = createApp();
  const server = app.listen(port, () => {
    console.log(`JB TALENT Express server running at http://localhost:${port}`);
  });
  server.on('error', (error) => {
    if (error.code !== 'EADDRINUSE') throw error;
    reportPortInUse(port);
  });
  return server;
}

const isMain = import.meta.main ?? (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href);
if (isMain) {
  startServer().catch((err) => {
    console.error(err);
  });
}
