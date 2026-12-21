import { isIP } from 'node:net';
import cors from 'cors';
import { ipKeyGenerator, rateLimit } from 'express-rate-limit';

function list(value = '') {
  return value.split(',').map((item) => item.trim()).filter(Boolean);
}

function trustedOrigin(value) {
  const url = new URL(value);
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password ||
      url.hostname.includes('*') || url.pathname !== '/' || url.search || url.hash) {
    throw new Error('CORS_ALLOWED_ORIGINS requires exact HTTP(S) origins.');
  }
  return url.origin;
}

function apiCors() {
  const allowed = new Set(list(process.env.CORS_ALLOWED_ORIGINS).map(trustedOrigin));
  const allowCrossOrigin = cors({ origin: [...allowed], credentials: true });
  return (req, res, next) => {
    res.vary('Origin');
    const origin = req.get('Origin');
    if (origin === undefined || origin === `${req.protocol}://${req.get('Host')}`) return next();
    if (!allowed.has(origin)) {
      return res.status(403).json({ error: 'Origin not allowed.' });
    }
    return allowCrossOrigin(req, res, next);
  };
}

function clientKey(req) {
  // Invalid forwarded values must never create arbitrary new rate-limit keys.
  return ipKeyGenerator(isIP(req.ip) ? req.ip : req.socket.remoteAddress, 64);
}

function publicLimit(limit, minutes, message) {
  return rateLimit({
    windowMs: minutes * 60_000,
    limit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { error: message },
    keyGenerator: clientKey,
  });
}

export function configurePublicApi(app) {
  const proxies = new Set(list(process.env.TRUSTED_PROXY_IPS));
  for (const address of proxies) {
    if (!isIP(address)) throw new Error('TRUSTED_PROXY_IPS requires individual proxy IP addresses.');
  }
  // Trust only a known immediate peer and its rightmost forwarded client IP.
  app.set('trust proxy', (address, hop) =>
    hop === 0 && proxies.has(address.replace(/^::ffff:/i, '')));

  app.use('/api', apiCors());
  app.post('/api/admin/login', rateLimit({
    windowMs: 15 * 60_000,
    limit: 20,
    keyGenerator: clientKey,
    skipSuccessfulRequests: true,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { error: 'Too many login attempts. Please try again later.' },
  }));
  app.use(['/api/health', '/api/jobs', '/api/applications'],
    publicLimit(120, 1, 'Too many requests. Please try again shortly.'));
  const submissions = publicLimit(12, 10, 'Too many applications. Please wait before trying again.');
  app.use('/api/applications', (req, res, next) =>
    req.method === 'POST' ? submissions(req, res, next) : next());
}
