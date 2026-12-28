import { Router } from 'express';
import rateLimit, { ipKeyGenerator } from 'express-rate-limit';
import { getLiveNews } from '../services/liveNews.js';
import { NEWS_DISCLAIMER } from '../services/newsCache.js';

export function createLiveNewsRouter(loadNews = getLiveNews) {
const router = Router();
const limiter = rateLimit({
  windowMs: 60_000,
  limit: 60,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  // Trust the last forwarded address only when the socket is the local nginx
  // proxy. nginx appends its actual remote address, defeating forged prefixes.
  keyGenerator: req => {
    const remote = req.socket.remoteAddress || '';
    const fromLocalProxy = ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(remote);
    const forwarded = req.headers['x-forwarded-for'];
    const client = fromLocalProxy && typeof forwarded === 'string'
      ? forwarded.split(',').at(-1)?.trim() || remote : remote;
    return ipKeyGenerator(client);
  },
  handler: (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.status(429).json({ error: 'Too many news requests. Please try again shortly.', disclaimer: NEWS_DISCLAIMER });
  },
});

router.get(['/api/public/live-news', '/api/live-news'], limiter, async (_req, res) => {
  // Cache lives on the server; keep stale/fresh metadata accurate in browsers.
  res.setHeader('Cache-Control', 'no-store');
  try {
    res.json(await loadNews());
  } catch {
    res.setHeader('Retry-After', '60');
    res.status(503).json({
      items: [], stale: true, fetchedAt: null,
      error: 'Market news is temporarily unavailable. Please check back shortly.',
      disclaimer: NEWS_DISCLAIMER,
    });
  }
});

return router;
}

export default createLiveNewsRouter();
