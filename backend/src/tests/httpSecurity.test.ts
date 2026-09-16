import express from 'express';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Server } from 'node:http';
import { installHttpSecurity } from '../middleware/httpSecurity.js';

describe('HTTP security', () => {
  let server: Server;
  let base: string;
  beforeAll(async () => {
    const app = express();
    installHttpSecurity(app);
    app.get('/api/health', (_req, res) => res.json({ status: 'active' }));
    server = await new Promise<Server>(resolve => {
      const listener = app.listen(0, '127.0.0.1', () => resolve(listener));
    });
    base = `http://127.0.0.1:${(server.address() as any).port}`;
  });
  afterAll(() => new Promise<void>((resolve, reject) => server.close(e => e ? reject(e) : resolve())));
  it.each([undefined, 'https://marketbeaconpro.com', 'https://www.marketbeaconpro.com'])('accepts trusted or absent Origin %s', async origin => {
    const res = await fetch(`${base}/api/health`, { headers: origin ? { Origin: origin } : {} });
    expect(res.status).toBe(200);
    if (origin) expect(res.headers.get('access-control-allow-origin')).toBe(origin);
  });
  it.each(['GET', 'OPTIONS'])('rejects untrusted %s without a server error', async method => {
    const res = await fetch(`${base}/api/health`, { method, headers: { Origin: 'https://evil.com' } });
    expect(res.status).toBe(403);
    expect((await res.json()).code).toBe('ORIGIN_NOT_ALLOWED');
    expect(res.headers.has('x-powered-by')).toBe(false);
    expect(res.headers.get('x-content-type-options')).toBe('nosniff');
    expect(res.headers.has('access-control-allow-origin')).toBe(false);
  });
  it('accepts trusted preflight', async () => {
    const res = await fetch(`${base}/api/health`, { method: 'OPTIONS', headers: {
      Origin: 'https://marketbeaconpro.com', 'Access-Control-Request-Method': 'POST',
    } });
    expect(res.status).toBe(204);
  });
  it.each(['GET', 'POST'])('never authenticates via retired dev login (%s)', async method => {
    const res = await fetch(`${base}/api/dev/login?email=admin@example.com`, { method, redirect: 'manual' });
    expect(res.status).toBe(404);
    expect(res.headers.has('set-cookie')).toBe(false);
    expect(res.headers.has('location')).toBe(false);
    expect(await res.json()).toEqual({ error: 'Not found' });
  });
});
