import { beforeAll, afterAll, describe, expect, it, vi } from 'vitest';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { Server } from 'node:http';
import { generate } from 'otplib';
import bcrypt from 'bcryptjs';

describe('real authentication and membership HTTP flows', () => {
  let server: Server, base: string, dir: string, db: any, token: string, userId: number;
  const post = async (route: string, body: any, auth?: string) => {
    const response = await fetch(base + route, { method: 'POST', headers: {
      'Content-Type': 'application/json', ...(auth ? { Authorization: `Bearer ${auth}` } : {}),
    }, body: JSON.stringify(body) });
    return { response, body: await response.json() };
  };
  const me = (auth: string) => fetch(base + '/api/auth/me', { headers: { Authorization: `Bearer ${auth}` } });
  beforeAll(async () => {
    dir = await mkdtemp(path.join(tmpdir(), 'marketbeacon-auth-test-'));
    vi.stubEnv('NODE_ENV', 'test');
    vi.stubEnv('JWT_SECRET', 'isolated-test-secret-that-is-not-a-production-credential');
    vi.stubEnv('SQLITE_DATABASE_PATH', path.join(dir, 'test.db'));
    for (const key of ['TURSO_DATABASE_URL', 'TURSO_AUTH_TOKEN', 'SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY', 'TELEGRAM_BOT_TOKEN', 'N8N_API_KEY']) vi.stubEnv(key, '');
    vi.stubEnv('ADMIN_EMAILS', 'reserved-admin@example.test');
    const { app } = await import('../index.js');
    db = await (await import('../db.js')).initDB();
    server = await new Promise<Server>(resolve => {
      const listener = app.listen(0, '127.0.0.1', () => resolve(listener));
    });
    base = `http://127.0.0.1:${(server.address() as any).port}`;
  }, 30000);
  afterAll(async () => {
    if (server) await new Promise<void>(resolve => server.close(() => resolve()));
    db?.close();
    if (dir) await rm(dir, { recursive: true, force: true });
    vi.unstubAllEnvs();
  });
  it('registers a free user, ignoring injected tier/role, without leaking credential fields', async () => {
    const result = await post('/api/auth/register', { name: 'QA User', email: ' QA@example.test ', password: 'Qa-password-2026!', role: 'admin', tier: 'alpha' });
    expect(result.response.status).toBe(200);
    expect(result.body.user).toMatchObject({ email: 'qa@example.test', role: 'user', tier: 'free' });
    token = result.body.token; userId = result.body.user.id;
    expect(result.response.headers.get('set-cookie')).toContain('HttpOnly');
    const profile = await (await me(token)).json();
    expect(profile.user).not.toHaveProperty('password');
    expect(profile.user).not.toHaveProperty('pin_hash');
    expect(profile.user).not.toHaveProperty('twofa_secret');
  });
  it('rejects weak passwords and reserved administrator signup', async () => {
    expect((await post('/api/auth/register', { name: 'QA', email: 'x@example.test', password: '123' })).response.status).toBe(400);
    expect((await post('/api/auth/register', { name: 'QA', email: 'reserved-admin@example.test', password: 'Qa-password-2026!' })).response.status).toBe(400);
  });
  it('requires a valid password and rejects the old GOOGLE administrator bypass', async () => {
    expect((await post('/api/auth/login', { email: 'qa@example.test', password: 'wrong' })).response.status).toBe(401);
    expect((await post('/api/auth/login', { email: 'qa@example.test', password: 'Qa-password-2026!' })).response.status).toBe(200);
    await db.run('INSERT INTO users (name, email, password, role, tier) VALUES (?, ?, ?, ?, ?)', ['QA Admin', 'reserved-admin@example.test', 'GOOGLE', 'admin', 'alpha']);
    expect((await post('/api/auth/login', { email: 'reserved-admin@example.test', password: 'anything' })).response.status).toBe(401);
  });
  it('denies normal users administrative and premium endpoints', async () => {
    const headers = { Authorization: `Bearer ${token}` };
    expect((await fetch(base + '/api/admin/users', { headers })).status).toBe(403);
    expect((await fetch(base + '/api/subscriptions/check', { headers })).status).toBe(403);
    expect((await fetch(base + '/api/backtest/audit?strategy=SMA_BCD', { headers })).status).toBe(403);
  });
  it('blocks disabled users and downgrades expired memberships on the request', async () => {
    await db.run('UPDATE users SET is_active = 0 WHERE id = ?', [userId]);
    expect((await me(token)).status).toBe(403);
    expect((await post('/api/auth/login', { email: 'qa@example.test', password: 'Qa-password-2026!' })).response.status).toBe(403);
    await db.run("UPDATE users SET is_active = 1, tier = 'alpha', subscription_expiry = '2020-01-01T00:00:00.000Z' WHERE id = ?", [userId]);
    expect((await (await me(token)).json()).user.tier).toBe('free');
  });
  it('sets up and enforces authenticator verification across password and PIN login', async () => {
    const setup = await post('/api/user/2fa/setup', {}, token);
    expect(setup.response.status).toBe(200);
    expect(setup.body.qrDataUrl).toMatch(/^data:image\/png/);
    const code = await generate({ secret: setup.body.secret });
    const enabled = await post('/api/user/2fa/verify', { token: code }, token);
    expect(enabled.response.status).toBe(200);
    expect((await me(token)).status).toBe(401);
    token = enabled.body.token;
    expect((await me(token)).status).toBe(200);
    const login = await post('/api/auth/login', { email: 'qa@example.test', password: 'Qa-password-2026!' });
    expect(login.body.requiresTwoFactor).toBe(true);
    expect(login.body.token).toBeUndefined();
    expect(login.response.headers.get('set-cookie')).toBeNull();
    expect((await me(login.body.challengeToken)).status).toBe(401);
    const verified = await post('/api/auth/2fa', { challengeToken: login.body.challengeToken, token: code });
    expect(verified.response.status).toBe(200);
    expect((await me(verified.body.token)).status).toBe(200);
    await db.run('UPDATE users SET pin_hash = ? WHERE id = ?', [await bcrypt.hash('8392', 8), userId]);
    expect((await post('/api/auth/verify-pin', { email: 'qa@example.test', pin: '8392' })).body.requiresTwoFactor).toBe(true);
  });
  it('records a manually verified payment atomically before granting access', async () => {
    await db.run('UPDATE users SET twofa_enabled = 0, twofa_secret = NULL, tier = \'free\', subscription_expiry = NULL WHERE id = ?', [userId]);
    token = (await post('/api/auth/login', { email: 'qa@example.test', password: 'Qa-password-2026!' })).body.token;
    const request = await post('/api/user/upgrade-request', { requested_tier: 'pro', billing_cycle: 'monthly', transaction_id: '123456789012' }, token);
    expect(request.body).toMatchObject({ success: true, status: 'pending' });
    const row = await db.get('SELECT id FROM upgrade_requests WHERE transaction_id = ?', ['123456789012']);
    const adminHash = await bcrypt.hash('Admin-password-2026!', 12);
    const adminInsert = await db.run('INSERT INTO users (name, email, password, role, tier, is_active) VALUES (?, ?, ?, ?, ?, 1)', ['Admin', 'verified-admin@example.test', adminHash, 'admin', 'alpha']);
    const adminToken = (await post('/api/auth/login', { email: 'verified-admin@example.test', password: 'Admin-password-2026!' })).body.token;
    expect((await post(`/api/admin/upgrade-requests/${row.id}/approve`, {}, adminToken)).response.status).toBe(400);
    const approved = await post(`/api/admin/upgrade-requests/${row.id}/approve`, { paymentVerified: true }, adminToken);
    expect(approved.body).toMatchObject({ success: true, tier: 'pro' });
    expect((await db.get('SELECT tier FROM users WHERE id = ?', [userId])).tier).toBe('pro');
    expect(await db.get('SELECT * FROM payment_transactions WHERE transaction_ref = ?', ['123456789012'])).toMatchObject({ amount: 99, verified: 1, verified_by: adminInsert.lastID });
    expect((await db.get('SELECT status FROM upgrade_requests WHERE id = ?', [row.id])).status).toBe('approved');
  });
});
