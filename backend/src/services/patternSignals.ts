import { getDB } from '../db.js';
import { isPatternExpired, formatDate } from '../utils/marketCalendar.js';

export interface PatternSignal {
  id?: number;
  symbol: string;
  strategy: string;
  tranche?: string;
  triggerDate: string; // YYYY-MM-DD
  entryPrice: number;
  targetPrice: number;
  currentPrice: number;
  status: 'ACTIVE' | 'EXPIRED' | 'TARGET_HIT' | 'STOP_LOSS';
  rawData: string; // JSON string of full pattern data
  createdAt?: string;
  updatedAt?: string;
}

/**
 * Save or update a pattern signal
 */
export async function upsertPatternSignal(signal: PatternSignal): Promise<number> {
  const db = getDB();
  
  const existing = await db.get(
    `SELECT id FROM pattern_signals WHERE symbol = ? AND strategy = ? AND tranche = ?`,
    [signal.symbol, signal.strategy, signal.tranche || '']
  );
  
  if (existing) {
    await db.run(
      `UPDATE pattern_signals 
       SET triggerDate = ?, entryPrice = ?, targetPrice = ?, currentPrice = ?, 
           status = ?, rawData = ?, updatedAt = CURRENT_TIMESTAMP
       WHERE id = ?`,
      [
        signal.triggerDate,
        signal.entryPrice,
        signal.targetPrice,
        signal.currentPrice,
        signal.status,
        signal.rawData,
        existing.id
      ]
    );
    return existing.id;
  } else {
    const result = await db.run(
      `INSERT INTO pattern_signals 
       (symbol, strategy, tranche, triggerDate, entryPrice, targetPrice, currentPrice, status, rawData)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        signal.symbol,
        signal.strategy,
        signal.tranche || '',
        signal.triggerDate,
        signal.entryPrice,
        signal.targetPrice,
        signal.currentPrice,
        signal.status,
        signal.rawData
      ]
    );
    return result.lastID;
  }
}

/**
 * Get active pattern signals for a symbol
 */
export async function getActivePatternSignals(symbol: string): Promise<PatternSignal[]> {
  const db = getDB();
  return await db.all(
    `SELECT * FROM pattern_signals 
     WHERE symbol = ? AND status = 'ACTIVE'
     ORDER BY triggerDate DESC`,
    [symbol]
  );
}

/**
 * Get all active pattern signals
 */
export async function getAllActivePatternSignals(): Promise<PatternSignal[]> {
  const db = getDB();
  return await db.all(
    `SELECT * FROM pattern_signals 
     WHERE status = 'ACTIVE'
     ORDER BY triggerDate DESC`
  );
}

/**
 * Expire old pattern signals based on trading days
 * Returns the number of expired signals
 */
export async function expireOldPatterns(maxTradingDays: number = 5): Promise<number> {
  const db = getDB();
  
  // Get all active signals
  const activeSignals = await getAllActivePatternSignals();
  let expiredCount = 0;
  
  for (const signal of activeSignals) {
    if (isPatternExpired(signal.triggerDate, maxTradingDays)) {
      await db.run(
        `UPDATE pattern_signals SET status = 'EXPIRED', updatedAt = CURRENT_TIMESTAMP WHERE id = ? AND status = 'ACTIVE' AND triggerDate = ?`,
        [signal.id, signal.triggerDate]
      );
      expiredCount++;
      console.log(`📅 Expired pattern: ${signal.symbol} ${signal.strategy} ${signal.tranche || ''} (triggered ${signal.triggerDate})`);
    }
  }
  
  return expiredCount;
}

/**
 * Mark a pattern signal as target hit
 */
export async function markTargetHit(symbol: string, strategy: string, tranche: string = ''): Promise<void> {
  const db = getDB();
  await db.run(
    `UPDATE pattern_signals SET status = 'TARGET_HIT', updatedAt = CURRENT_TIMESTAMP 
     WHERE symbol = ? AND strategy = ? AND tranche = ? AND status = 'ACTIVE'`,
    [symbol, strategy, tranche]
  );
}

/**
 * Mark a pattern signal as stop loss hit
 */
export async function markStopLossHit(symbol: string, strategy: string, tranche: string = ''): Promise<void> {
  const db = getDB();
  await db.run(
    `UPDATE pattern_signals SET status = 'STOP_LOSS', updatedAt = CURRENT_TIMESTAMP 
     WHERE symbol = ? AND strategy = ? AND tranche = ? AND status = 'ACTIVE'`,
    [symbol, strategy, tranche]
  );
}

/**
 * Get pattern signal statistics
 */
export async function getPatternSignalStats(): Promise<{
  total: number;
  active: number;
  expired: number;
  targetHit: number;
  stopLoss: number;
  byStrategy: Record<string, number>;
}> {
  const db = getDB();
  
  const total = await db.get(`SELECT COUNT(*) as count FROM pattern_signals`);
  const active = await db.get(`SELECT COUNT(*) as count FROM pattern_signals WHERE status = 'ACTIVE'`);
  const expired = await db.get(`SELECT COUNT(*) as count FROM pattern_signals WHERE status = 'EXPIRED'`);
  const targetHit = await db.get(`SELECT COUNT(*) as count FROM pattern_signals WHERE status = 'TARGET_HIT'`);
  const stopLoss = await db.get(`SELECT COUNT(*) as count FROM pattern_signals WHERE status = 'STOP_LOSS'`);
  
  const byStrategyRows = await db.all(
    `SELECT strategy, COUNT(*) as count FROM pattern_signals WHERE status = 'ACTIVE' GROUP BY strategy`
  );
  
  const byStrategy: Record<string, number> = {};
  for (const row of byStrategyRows) {
    byStrategy[row.strategy] = row.count;
  }
  
  return {
    total: total?.count || 0,
    active: active?.count || 0,
    expired: expired?.count || 0,
    targetHit: targetHit?.count || 0,
    stopLoss: stopLoss?.count || 0,
    byStrategy
  };
}

/**
 * Clean up old expired signals (older than 90 days)
 */
export async function cleanupOldSignals(daysToKeep: number = 90): Promise<number> {
  const db = getDB();
  const cutoffDate = new Date();
  cutoffDate.setDate(cutoffDate.getDate() - daysToKeep);
  const cutoffStr = formatDate(cutoffDate);
  
  const result = await db.run(
    `DELETE FROM pattern_signals 
     WHERE status IN ('EXPIRED', 'TARGET_HIT', 'STOP_LOSS') 
     AND updatedAt < ?`,
    [cutoffStr]
  );
  
  return result.lastID || 0;
}

/**
 * Initialize pattern_signals table
 */
export async function initPatternSignalsTable(): Promise<void> {
  const db = getDB();
  
  await db.exec(`
    CREATE TABLE IF NOT EXISTS pattern_signals (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      symbol TEXT NOT NULL,
      strategy TEXT NOT NULL,
      tranche TEXT DEFAULT '',
      triggerDate TEXT NOT NULL,
      entryPrice REAL NOT NULL,
      targetPrice REAL NOT NULL,
      currentPrice REAL NOT NULL,
      status TEXT NOT NULL DEFAULT 'ACTIVE',
      rawData TEXT NOT NULL,
      createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
      updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(symbol, strategy, tranche)
    )
  `);
  
  // Create index for efficient querying
  await db.exec(`
    CREATE INDEX IF NOT EXISTS idx_pattern_signals_symbol_status 
    ON pattern_signals(symbol, status)
  `).catch(() => {});
  
  await db.exec(`
    CREATE INDEX IF NOT EXISTS idx_pattern_signals_triggerDate 
    ON pattern_signals(triggerDate)
  `).catch(() => {});
  
  await db.exec(`
    CREATE INDEX IF NOT EXISTS idx_pattern_signals_status 
    ON pattern_signals(status)
  `).catch(() => {});
  
  console.log('✅ pattern_signals table initialized');
}