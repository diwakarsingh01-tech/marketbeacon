import type { Express } from 'express';
import cors from 'cors';
import helmet from 'helmet';

export function installHttpSecurity(app: Express) {
  app.disable('x-powered-by');
  app.use(helmet({ contentSecurityPolicy: false, crossOriginEmbedderPolicy: false }));
  const allowedOrigins = new Set([
    'https://marketbeaconpro.com',
    'https://www.marketbeaconpro.com',
    ...(process.env.NODE_ENV === 'development' ? [
      'http://localhost:5173', 'http://127.0.0.1:5173', 'http://localhost:4173',
    ] : []),
  ]);
  app.use((req, res, next) => {
    res.vary('Origin');
    const origin = req.get('Origin');
    if (origin && !allowedOrigins.has(origin)) {
      res.status(403).json({ error: 'Origin not allowed', code: 'ORIGIN_NOT_ALLOWED' });
      return;
    }
    next();
  });
  app.use(cors({ origin: true, credentials: true }));
  // Retired in every environment: no account lookup, token, or redirect.
  app.all('/api/dev/login', (_req, res) => {
    res.status(404).json({ error: 'Not found' });
  });
}
