/**
 * MarketBeacon Dummy Portfolio Engine — Stub
 *
 * This is a minimal stub to allow the central scheduler to compile.
 * Full implementation will be added in Phase 4.
 */

import { initDB, getDB } from '../db.js';
import { formatIstDate, getIstNow } from '../utils/marketCalendarIst.js';
import { getMarketSnapshot, updateMarketSnapshot } from '../screener.js';

/** Generate unique trade ID */
function generateTradeId(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `TRD-${y}${m}${d}-${String(Date.now()).slice(-6)}`;
}

/** Initialize portfolio tables */
export async function initPortfolioTables(): Promise<void> {
  const db = getDB();

  // Portfolio configuration
  await db.exec(`
    CREATE TABLE IF NOT EXISTS portfolio_config (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      starting_capital REAL NOT NULL DEFAULT 1000000,
      max_position_size_pct REAL NOT NULL DEFAULT 5,
      max_positions INTEGER NOT NULL DEFAULT 20,
      cash_balance REAL NOT NULL DEFAULT 1000000,
      reinvest_profits INTEGER NOT NULL DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Initialize default config if not exists
  const existing = await db.get('SELECT id FROM portfolio_config WHERE id = 1');
  if (!existing) {
    await db.run(
      `INSERT INTO portfolio_config (id, starting_capital, max_position_size_pct, max_positions, cash_balance, reinvest_profits)
       VALUES (1, 1000000, 5, 20, 1000000, 1)`
    );
  }

  // Open positions
  await db.exec(`
    CREATE TABLE IF NOT EXISTS portfolio_positions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      symbol TEXT NOT NULL,
      segment TEXT,
      sub_segment TEXT,
      basket TEXT,
      signal_date TEXT NOT NULL,
      entry_date TEXT NOT NULL,
      entry_price REAL NOT NULL,
      quantity INTEGER NOT NULL,
      capital_allocated REAL NOT NULL,
      target_price REAL,
      stop_loss_price REAL,
      risk_reward REAL,
      entry_reason TEXT,
      entry_rule TEXT,
      status TEXT NOT NULL DEFAULT 'OPEN',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);
  await db.exec(`CREATE INDEX IF NOT EXISTS idx_portfolio_positions_status ON portfolio_positions(status)`);
  await db.exec(`CREATE INDEX IF NOT EXISTS idx_portfolio_positions_symbol ON portfolio_positions(symbol)`);

  // Closed positions (trade history)
  await db.exec(`
    CREATE TABLE IF NOT EXISTS portfolio_trades (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      trade_id TEXT NOT NULL UNIQUE,
      symbol TEXT NOT NULL,
      segment TEXT,
      sub_segment TEXT,
      basket TEXT,
      entry_date TEXT NOT NULL,
      entry_price REAL NOT NULL,
      exit_date TEXT,
      exit_price REAL,
      quantity INTEGER NOT NULL,
      invested_capital REAL NOT NULL,
      gross_pnl REAL,
      pnl_pct REAL,
      holding_days INTEGER,
      target_price REAL,
      stop_loss_price REAL,
      exit_reason TEXT,
      entry_rule TEXT,
      exit_rule TEXT,
      status TEXT NOT NULL DEFAULT 'OPEN',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);
  await db.exec(`CREATE INDEX IF NOT EXISTS idx_portfolio_trades_symbol ON portfolio_trades(symbol)`);
  await db.exec(`CREATE INDEX IF NOT EXISTS idx_portfolio_trades_entry ON portfolio_trades(entry_date)`);

  // Daily portfolio snapshots
  await db.exec(`
    CREATE TABLE IF NOT EXISTS portfolio_snapshots (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      snapshot_date TEXT NOT NULL UNIQUE,
      portfolio_value REAL NOT NULL,
      cash_balance REAL NOT NULL,
      invested_amount REAL NOT NULL,
      realised_pnl REAL NOT NULL DEFAULT 0,
      unrealised_pnl REAL NOT NULL DEFAULT 0,
      total_pnl REAL NOT NULL DEFAULT 0,
      return_pct REAL NOT NULL DEFAULT 0,
      open_positions INTEGER NOT NULL DEFAULT 0,
      closed_positions INTEGER NOT NULL DEFAULT 0,
      targets_achieved INTEGER NOT NULL DEFAULT 0,
      stop_losses_hit INTEGER NOT NULL DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);
  await db.exec(`CREATE INDEX IF NOT EXISTS idx_portfolio_snapshots_date ON portfolio_snapshots(snapshot_date)`);

  // Audit trail
  await db.exec(`
    CREATE TABLE IF NOT EXISTS portfolio_audit_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      action TEXT NOT NULL,
      symbol TEXT,
      trade_id TEXT,
      details TEXT,
      rule_id TEXT,
      signal_date TEXT,
      entry_price REAL,
      exit_price REAL,
      data_source TEXT,
      calculation_timestamp TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);
  await db.exec(`CREATE INDEX IF NOT EXISTS idx_portfolio_audit_trade ON portfolio_audit_log(trade_id)`);
  await db.exec(`CREATE INDEX IF NOT EXISTS idx_portfolio_audit_symbol ON portfolio_audit_log(symbol)`);
}

/** Get portfolio configuration */
export async function getPortfolioConfig(): Promise<any> {
  const db = getDB();
  return db.get('SELECT * FROM portfolio_config WHERE id = 1');
}

/** Update portfolio configuration */
export async function updatePortfolioConfig(config: Partial<{
  startingCapital: number;
  maxPositionSizePct: number;
  maxPositions: number;
  cashBalance: number;
  reinvestProfits: number;
}>): Promise<void> {
  const db = getDB();
  const fields: string[] = [];
  const values: any[] = [];

  if (config.startingCapital !== undefined) { fields.push('starting_capital = ?'); values.push(config.startingCapital); }
  if (config.maxPositionSizePct !== undefined) { fields.push('max_position_size_pct = ?'); values.push(config.maxPositionSizePct); }
  if (config.maxPositions !== undefined) { fields.push('max_positions = ?'); values.push(config.maxPositions); }
  if (config.cashBalance !== undefined) { fields.push('cash_balance = ?'); values.push(config.cashBalance); }
  if (config.reinvestProfits !== undefined) { fields.push('reinvest_profits = ?'); values.push(config.reinvestProfits); }

  if (fields.length > 0) {
    fields.push('updated_at = CURRENT_TIMESTAMP');
    await db.run(`UPDATE portfolio_config SET ${fields.join(', ')} WHERE id = 1`, values);
  }
}

/** Run daily portfolio update */
export async function runDailyUpdate(): Promise<any> {
  const today = formatIstDate(getIstNow());
  console.log(`📊 [PORTFOLIO] Daily update for ${today}`);
  await initPortfolioTables();
  const config = await getPortfolioConfig();
  const db = getDB();
  const openPositions = await db.all('SELECT * FROM portfolio_positions WHERE status = ?', 'OPEN');
  const allTrades = await db.all('SELECT * FROM portfolio_trades ORDER BY entry_date DESC');
  const latestSnapshot = await db.get('SELECT * FROM portfolio_snapshots ORDER BY snapshot_date DESC LIMIT 1');

  let totalInvested = latestSnapshot?.invested_amount || 0;
  let realisedPnl = latestSnapshot?.realised_pnl || 0;
  let unrealisedPnl = latestSnapshot?.unrealised_pnl || 0;
  let cashBalance = config.cash_balance || 1000000;
  let targetsAchieved = latestSnapshot?.targets_achieved || 0;
  let stopLosses = latestSnapshot?.stop_losses_hit || 0;
  const now = new Date();

  for (const pos of openPositions) {
    try {
      const snap = getMarketSnapshot();
      const s = snap[pos.symbol];
      if (!s || !s.quotes || s.quotes.length === 0) continue;
      const lastQuote = s.quotes[s.quotes.length - 1];
      const currentPrice = lastQuote.close;
      const currentValue = pos.quantity * currentPrice;
      const dayChange = pos.quantity * (currentPrice - (pos.entry_price || 0));
      unrealisedPnl += dayChange;

      if (pos.target_price && currentPrice >= pos.target_price) {
        targetsAchieved++;
        realisedPnl += currentValue - pos.capital_allocated;
        await db.run('UPDATE portfolio_positions SET status = ?, exit_price = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?', ['TARGET', currentPrice, pos.id]);
        await db.run('INSERT INTO portfolio_trades (trade_id, symbol, entry_date, exit_date, entry_price, exit_price, quantity, invested_capital, gross_pnl, pnl_pct, holding_days, target_price, stop_loss_price, exit_reason, entry_rule, exit_rule, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)', [generateTradeId(), pos.symbol, pos.entry_date, today, pos.entry_price, currentPrice, pos.quantity, pos.capital_allocated, currentValue - pos.capital_allocated, ((currentPrice - pos.entry_price) / pos.entry_price) * 100, Math.floor((now.getTime() - new Date(pos.entry_date).getTime()) / 86400000), pos.target_price, pos.stop_loss_price, 'TARGET_HIT', pos.entry_rule || 'AUTO', 'TARGET', 'CLOSED']);
        await addAuditLog({ action: 'TARGET_HIT', symbol: pos.symbol, tradeId: generateTradeId(), details: `Target reached: ${currentPrice}`, entryPrice: pos.entry_price, exitPrice: currentPrice, dataSource: 'PORTFOLIO_ENGINE' });
        continue;
      }
      if (pos.stop_loss_price && currentPrice <= pos.stop_loss_price) {
        stopLosses++;
        realisedPnl += currentValue - pos.capital_allocated;
        await db.run('UPDATE portfolio_positions SET status = ?, exit_price = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?', ['STOP_LOSS', currentPrice, pos.id]);
        await db.run('INSERT INTO portfolio_trades (trade_id, symbol, entry_date, exit_date, entry_price, exit_price, quantity, invested_capital, gross_pnl, pnl_pct, holding_days, target_price, stop_loss_price, exit_reason, entry_rule, exit_rule, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)', [generateTradeId(), pos.symbol, pos.entry_date, today, pos.entry_price, currentPrice, pos.quantity, pos.capital_allocated, currentValue - pos.capital_allocated, ((currentPrice - pos.entry_price) / pos.entry_price) * 100, Math.floor((now.getTime() - new Date(pos.entry_date).getTime()) / 86400000), pos.target_price, pos.stop_loss_price, 'STOP_LOSS', pos.entry_rule || 'AUTO', 'STOP_LOSS', 'CLOSED']);
        await addAuditLog({ action: 'STOP_LOSS', symbol: pos.symbol, tradeId: generateTradeId(), details: `Stop loss hit: ${currentPrice}`, entryPrice: pos.entry_price, exitPrice: currentPrice, dataSource: 'PORTFOLIO_ENGINE' });
        continue;
      }
    } catch { continue; }
  }

  const allClosed = await db.all('SELECT * FROM portfolio_trades WHERE status = ?', 'CLOSED');
  const winningTrades = allClosed.filter(t => (t.gross_pnl || 0) > 0);
  const losingTrades = allClosed.filter(t => (t.gross_pnl || 0) <= 0);
  const winRate = allClosed.length > 0 ? Math.round((winningTrades.length / allClosed.length) * 10000) / 100 : 0;
  const avgGain = winningTrades.length > 0 ? Math.round((winningTrades.reduce((s, t) => s + (t.gross_pnl || 0), 0) / winningTrades.length) * 100) / 100 : 0;
  const avgLoss = losingTrades.length > 0 ? Math.round((losingTrades.reduce((s, t) => s + (t.gross_pnl || 0), 0) / losingTrades.length) * 100) / 100 : 0;
  const sortedByPnl = [...allClosed].sort((a, b) => (b.gross_pnl || 0) - (a.gross_pnl || 0));
  const bestTrade = sortedByPnl.length > 0 ? sortedByPnl[0] : null;
  const worstTrade = sortedByPnl.length > 0 ? sortedByPnl[sortedByPnl.length - 1] : null;
  const holdingPeriods = allClosed.filter(t => t.holding_days).map(t => t.holding_days);
  const avgHoldingPeriod = holdingPeriods.length > 0 ? Math.round(holdingPeriods.reduce((s, h) => s + h, 0) / holdingPeriods.length * 10) / 10 : 0;
  const currentValue = Math.round((config.starting_capital || 1000000) + totalInvested + unrealisedPnl);
  const totalReturn = Math.round((totalInvested + unrealisedPnl) * 100) / 100;
  const totalReturnPct = config.starting_capital > 0 ? Math.round(((totalInvested + unrealisedPnl) / config.starting_capital) * 10000) / 100 : 0;

  await db.run('INSERT OR REPLACE INTO portfolio_snapshots (snapshot_date, portfolio_value, cash_balance, invested_amount, realised_pnl, unrealised_pnl, total_pnl, return_pct, open_positions, closed_positions, targets_achieved, stop_losses_hit) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)', [today, currentValue, cashBalance, totalInvested, realisedPnl, unrealisedPnl, totalReturn, totalReturnPct, openPositions.length, allClosed.length, targetsAchieved, stopLosses]);
  await db.run('UPDATE portfolio_config SET updated_at = CURRENT_TIMESTAMP WHERE id = 1');

  return { updated: true, date: today, portfolioValue: currentValue, totalReturn, totalReturnPct, openPositions: openPositions.length, targetsAchieved, stopLosses, winRate, avgGain, avgLoss, bestTrade, worstTrade, avgHoldingPeriod, unrealisedPnl, realisedPnl };
}

/** Month-end close */
export async function closeMonth(): Promise<void> {
  console.log(`📅 [PORTFOLIO] Month-end close`);
  await runDailyUpdate();
  const db = getDB();
  const today = formatIstDate(getIstNow());
  const monthStart = new Date();
  monthStart.setDate(1);
  monthStart.setHours(0, 0, 0, 0);
  const monthEnd = new Date();
  monthEnd.setMonth(monthEnd.getMonth() + 1);
  monthEnd.setDate(0);
  monthEnd.setHours(23, 59, 59, 999);
  const monthlyTrades = await db.all('SELECT * FROM portfolio_trades WHERE entry_date >= ? AND entry_date <= ? AND status = ?', [formatIstDate(monthStart), formatIstDate(monthEnd), 'CLOSED']);
  const monthlyPnl = monthlyTrades.reduce((s, t) => s + (t.gross_pnl || 0), 0);
  const monthlyWinRate = monthlyTrades.length > 0 ? Math.round((monthlyTrades.filter(t => (t.gross_pnl || 0) > 0).length / monthlyTrades.length) * 10000) / 100 : 0;
  await addAuditLog({ action: 'MONTH_END', details: `Month-end: ${monthlyTrades.length} trades, PnL=${monthlyPnl}, WinRate=${monthlyWinRate}%`, dataSource: 'PORTFOLIO_ENGINE' });
  console.log(`📅 [PORTFOLIO] Month-end complete: ${monthlyTrades.length} trades, PnL=${monthlyPnl}, WinRate=${monthlyWinRate}%`);
}

/** Quarter-end close */
export async function closeQuarter(): Promise<void> {
  console.log(`📅 [PORTFOLIO] Quarter-end close`);
  await runDailyUpdate();
  const db = getDB();
  const today = formatIstDate(getIstNow());
  const month = getIstNow().getMonth();
  const quarterStartMonth = Math.floor(month / 3) * 3;
  const qStart = new Date(getIstNow().getFullYear(), quarterStartMonth, 1);
  const qEnd = new Date(getIstNow().getFullYear(), quarterStartMonth + 3, 0, 23, 59, 59, 999);
  const quarterlyTrades = await db.all('SELECT * FROM portfolio_trades WHERE entry_date >= ? AND entry_date <= ? AND status = ?', [formatIstDate(qStart), formatIstDate(qEnd), 'CLOSED']);
  const quarterlyPnl = quarterlyTrades.reduce((s, t) => s + (t.gross_pnl || 0), 0);
  const quarterlyWinRate = quarterlyTrades.length > 0 ? Math.round((quarterlyTrades.filter(t => (t.gross_pnl || 0) > 0).length / quarterlyTrades.length) * 10000) / 100 : 0;
  await addAuditLog({ action: 'QUARTER_END', details: `Quarter-end: ${quarterlyTrades.length} trades, PnL=${quarterlyPnl}, WinRate=${quarterlyWinRate}%`, dataSource: 'PORTFOLIO_ENGINE' });
  console.log(`📅 [PORTFOLIO] Quarter-end complete: ${quarterlyTrades.length} trades, PnL=${quarterlyPnl}, WinRate=${quarterlyWinRate}%`);
}

/** Get portfolio summary for dashboard */
export async function getPortfolioSummary(): Promise<any> {
  const config = await getPortfolioConfig();
  const db = getDB();

  const openPositions = await db.all('SELECT * FROM portfolio_positions WHERE status = "OPEN"');
  const closedTrades = await db.all('SELECT * FROM portfolio_trades WHERE status = "CLOSED"');
  const latestSnapshot = await db.get('SELECT * FROM portfolio_snapshots ORDER BY snapshot_date DESC LIMIT 1');

  return {
    startingCapital: config?.starting_capital || 1000000,
    currentValue: latestSnapshot?.portfolio_value || config?.starting_capital || 1000000,
    cash: config?.cash_balance || 1000000,
    invested: latestSnapshot?.invested_amount || 0,
    totalReturn: latestSnapshot?.total_pnl || 0,
    totalReturnPct: latestSnapshot?.return_pct || 0,
    realisedPnL: latestSnapshot?.realised_pnl || 0,
    unrealisedPnL: latestSnapshot?.unrealised_pnl || 0,
    openPositions: openPositions.length,
    closedPositions: closedTrades.length,
    targetsAchieved: latestSnapshot?.targets_achieved || 0,
    stopLosses: latestSnapshot?.stop_losses_hit || 0,
    winRate: 0,
    avgGain: 0,
    avgLoss: 0,
    bestTrade: null,
    worstTrade: null,
    avgHoldingPeriod: 0,
  };
}

/** Get open positions */
export async function getOpenPositions(): Promise<any[]> {
  const db = getDB();
  return db.all('SELECT * FROM portfolio_positions WHERE status = "OPEN" ORDER BY entry_date DESC');
}

/** Get trade history */
export async function getTradeHistory(limit: number = 100): Promise<any[]> {
  const db = getDB();
  return db.all('SELECT * FROM portfolio_trades ORDER BY entry_date DESC LIMIT ?', [limit]);
}

/** Get daily snapshots */
export async function getDailySnapshots(limit: number = 252): Promise<any[]> {
  const db = getDB();
  return db.all('SELECT * FROM portfolio_snapshots ORDER BY snapshot_date DESC LIMIT ?', [limit]);
}

/** Add audit log entry */
export async function addAuditLog(entry: {
  action: string;
  symbol?: string;
  tradeId?: string;
  details?: string;
  ruleId?: string;
  signalDate?: string;
  entryPrice?: number;
  exitPrice?: number;
  dataSource?: string;
}): Promise<void> {
  const db = getDB();
  await db.run(
    `INSERT INTO portfolio_audit_log
     (action, symbol, trade_id, details, rule_id, signal_date, entry_price, exit_price, data_source, calculation_timestamp)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      entry.action,
      entry.symbol || null,
      entry.tradeId || null,
      entry.details || null,
      entry.ruleId || null,
      entry.signalDate || null,
      entry.entryPrice || null,
      entry.exitPrice || null,
      entry.dataSource || null,
      new Date().toISOString()
    ]
  );
}