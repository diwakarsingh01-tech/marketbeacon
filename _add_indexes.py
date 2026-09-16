import re

with open('backend/src/db.ts', 'r') as f:
    content = f.read()

anchor = "  console.log('✅ SQLite/Turso Integration Active!');"

idx_lines = [
    "  // ── Secondary indexes for production performance ──────────────────",
    "  await tursoClient.execute(`CREATE INDEX IF NOT EXISTS idx_trades_user_id ON trades(user_id)`).catch(() => {});",
    "  await tursoClient.execute(`CREATE INDEX IF NOT EXISTS idx_trades_symbol ON trades(symbol)`).catch(() => {});",
    "  await tursoClient.execute(`CREATE INDEX IF NOT EXISTS idx_trades_entry_date ON trades(entry_date)`).catch(() => {});",
    "  await tursoClient.execute(`CREATE INDEX IF NOT EXISTS idx_portfolios_user_id ON portfolios(user_id)`).catch(() => {});",
    "  await tursoClient.execute(`CREATE INDEX IF NOT EXISTS idx_notifications_user_id ON notifications(user_id)`).catch(() => {});",
    "  await tursoClient.execute(`CREATE INDEX IF NOT EXISTS idx_feedback_created_at ON feedback(created_at)`).catch(() => {});",
    "  await tursoClient.execute(`CREATE INDEX IF NOT EXISTS idx_growth_lab_runs_created_at ON growth_lab_runs(created_at)`).catch(() => {});",
    "  await tursoClient.execute(`CREATE INDEX IF NOT EXISTS idx_growth_lab_runs_status ON growth_lab_runs(status)`).catch(() => {});",
    "  await tursoClient.execute(`CREATE INDEX IF NOT EXISTS idx_growth_picks_quarter ON growth_picks(quarter)`).catch(() => {});",
    "  await tursoClient.execute(`CREATE INDEX IF NOT EXISTS idx_admin_audit_log_created_at ON admin_audit_log(created_at)`).catch(() => {});",
    "  await tursoClient.execute(`CREATE INDEX IF NOT EXISTS idx_leads_leadpushdate ON leads(leadpushdate)`).catch(() => {});",
    "  await tursoClient.execute(`CREATE INDEX IF NOT EXISTS idx_payment_transactions_user_id ON payment_transactions(user_id)`).catch(() => {});",
    "  await tursoClient.execute(`CREATE INDEX IF NOT EXISTS idx_stock_snapshots_symbol ON stock_snapshots(symbol)`).catch(() => {});",
    "  await tursoClient.execute(`CREATE INDEX IF NOT EXISTS idx_trades_status ON trades(status)`).catch(() => {});",
    "",
]

idx_block = "\n".join(idx_lines) + anchor

if 'idx_trades_user_id' in content:
    print('Indexes already present')
else:
    content = content.replace(anchor, idx_block)
    with open('backend/src/db.ts', 'w') as f:
        f.write(content)
    print('Indexes added successfully')
