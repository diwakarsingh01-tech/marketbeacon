import bcrypt from 'bcryptjs';

export function normalizeEmail(value: unknown): string {
  return typeof value === 'string' ? value.trim().toLowerCase() : '';
}
export function validEmail(value: string): boolean {
  return value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}
export function validPassword(value: unknown): value is string {
  return typeof value === 'string' && value.length >= 8 && Buffer.byteLength(value, 'utf8') <= 72;
}
export async function verifyPassword(value: unknown, hash: unknown): Promise<boolean> {
  if (typeof value !== 'string' || typeof hash !== 'string' || !/^\$2[aby]\$\d{2}\$/.test(hash)) return false;
  if (Buffer.byteLength(value, 'utf8') > 72) return false;
  return bcrypt.compare(value, hash);
}
export function publicUser(user: any) {
  return {
    id: user.id, name: user.name, email: user.email,
    role: user.role === 'admin' ? 'admin' : 'user',
    tier: ['free', 'pro', 'alpha'].includes(user.tier) ? user.tier : 'free',
    subscription_start: user.subscription_start ?? null,
    subscription_expiry: user.subscription_expiry ?? null,
    created_at: user.created_at ?? null,
    twofa_enabled: Boolean(user.twofa_enabled),
    needsOnboarding: Boolean(user.needsOnboarding),
  };
}
