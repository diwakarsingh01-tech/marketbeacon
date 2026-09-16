import { getDB } from '../db.js';

const PRICES: Record<string, Record<string, number>> = {
  pro: { monthly: 99, yearly: 799 }, alpha: { monthly: 199, yearly: 1599 },
};
function fail(status: number, message: string): never { throw Object.assign(new Error(message), { status }); }

/** Manual settlement attested by an authenticated admin, never by a customer. */
export async function approveManualUpgrade(id: string, admin: any, ip: string) {
  return getDB().transaction(async (tx: any) => {
    const request = await tx.get('SELECT * FROM upgrade_requests WHERE id = ?', [id]);
    if (!request) fail(404, 'Payment request not found.');
    if (request.status === 'approved') return { alreadyApproved: true };
    if (request.status !== 'pending') fail(409, 'This request is no longer pending.');
    const amount = PRICES[request.requested_tier]?.[request.billing_cycle];
    if (!amount || !/^\d{12}$/.test(request.transaction_id)) fail(400, 'Request has an invalid plan or payment reference.');
    const user = await tx.get('SELECT * FROM users WHERE id = ?', [request.user_id]);
    if (!user || user.is_active === 0) fail(409, 'The account is unavailable or disabled.');
    const now = new Date();
    const previousExpiry = new Date(user.subscription_expiry || 0).getTime();
    const start = user.tier === request.requested_tier && previousExpiry > now.getTime() ? previousExpiry : now.getTime();
    if (user.tier === 'alpha' && request.requested_tier === 'pro' && previousExpiry > now.getTime()) fail(409, 'This user already has active Alpha access. Resolve the plan change before approving.');
    const expiry = new Date(start + (request.billing_cycle === 'yearly' ? 365 : 30) * 86400000).toISOString();
    await tx.run('INSERT INTO payment_transactions (user_id, amount, currency, payment_method, transaction_ref, status, verified, verified_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?)', [user.id, amount, 'INR', 'manual_upi', request.transaction_id, 'completed', 1, admin.id]);
    await tx.run('UPDATE users SET tier = ?, subscription_start = ?, subscription_expiry = ? WHERE id = ?', [request.requested_tier, now.toISOString(), expiry, user.id]);
    await tx.run("UPDATE upgrade_requests SET status = 'approved' WHERE id = ?", [id]);
    await tx.run('INSERT INTO admin_audit_log (admin_id, admin_email, action, target_user_id, target_email, old_value, new_value, ip_address) VALUES (?, ?, ?, ?, ?, ?, ?, ?)', [admin.id, admin.email, 'APPROVE_MANUAL_PAYMENT', user.id, user.email, JSON.stringify({ tier: user.tier, expiry: user.subscription_expiry }), JSON.stringify({ tier: request.requested_tier, expiry, transaction_id: request.transaction_id, amount, currency: 'INR', verifiedBy: admin.id }), ip]);
    return { tier: request.requested_tier, expiry };
  });
}
