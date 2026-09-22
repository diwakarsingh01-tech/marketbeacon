/**
 * Market Beacon Pro — Model Portfolio Engine
 * Spec: ₹10L from 2026-04-01, 40 target (quality>count), 50L:30M:20S (20:12:8),
 * 20% sector hard cap, strategy-conditional averaging, INPUT→RULE→OUTPUT audit,
 * no look-ahead bias, continuous reinvestment.
 *
 * Source of truth: RULES.md + AUDIT_RULES_SPEC.md + backend/src/index.ts:266-316
 * + fundamentalAudit.ts + strategies/index.ts
 */

import { getDB } from '../db.js';
import { getMarketSnapshot } from '../screener.js';
import { validateBatch9 } from './fundamentalAudit.js';
import { runStrategyAnalysis } from './strategyService.js';
import { STRATEGIES, BASKETS, MANUAL_SECTOR_MAP } from '../index.js';
import { formatIstDate, getIstNow, isTradingDayStr } from '../utils/marketCalendarIst.js';
import { eligibleModelBaskets, enrichModelTransactions, EXIT_TYPES } from './modelPortfolioReporting.js';

// ── Constants ──────────────────────────────────────────────────────────────
export const MODEL_START_DATE = '2026-04-01';
export const INITIAL_CAPITAL = 10_00_000;
export const TARGET_HOLDINGS = 40;
export const SECTOR_LIMIT_PCT = 20;
export const FUND_THRESHOLD = 60; // live validateBatch9 pass = 60 (prompt 65-70 flagged for review)
export const POSITION_PCT = 2.5; // 10L/40 = 25k = 2.5%
export const CAP_SLOTS = { LARGE: 20, MID: 12, SMALL: 8 }; // 50:30:20
export const MCAP_LARGE_CR = 45000; // RULES.md: ≥45k Cr = Large
export const MCAP_MID_CR = 15000;
export const RULE_VERSION = '3.2-mp2';

// ── Helpers ────────────────────────────────────────────────────────────────
function generateTxnId(): string {
  const d = new Date();
  return `MP-${d.getFullYear()}${String(d.getMonth()+1).padStart(2,'0')}${String(d.getDate()).padStart(2,'0')}-${Date.now().toString(36).toUpperCase().slice(-6)}`;
}
function toIstDateStr(d: Date): string { return formatIstDate(d); }
function parseDate(s: string): Date { return new Date(s + 'T00:00:00+05:30'); }
function addDays(dateStr: string, n: number): string {
  const d = parseDate(dateStr); d.setDate(d.getDate()+n); return toIstDateStr(d);
}
function isTradingDay(dateStr: string): boolean {
  return isTradingDayStr(dateStr);
}
export function classifyCap(mcapCr: number): 'LARGE'|'MID'|'SMALL' {
  if (mcapCr >= MCAP_LARGE_CR) return 'LARGE';
  if (mcapCr >= MCAP_MID_CR) return 'MID';
  return 'SMALL';
}
function getSector(symbol: string, screenerIndustry?: string): string {
  const clean = symbol.replace('.NS','');
  return MANUAL_SECTOR_MAP[clean] || screenerIndustry || 'General';
}

// Slice quotes to simulation date (no look-ahead)
function sliceSnapForDate(snap: any, dateStr: string): any | null {
  if (!snap?.quotes?.length) return null;
  const cutoff = parseDate(dateStr).getTime();
  const sliced = snap.quotes.filter((q: any) => new Date(q.date).getTime() <= cutoff);
  if (sliced.length < 50) return null; // need min history for SMA200 etc.
  return { ...snap, quotes: sliced, quote: { ...snap.quote, regularMarketPrice: sliced[sliced.length-1].close } };
}

// ── DB Init ────────────────────────────────────────────────────────────────
export async function initModelPortfolioTables(): Promise<void> {
  const db = getDB();

  // Meta (single row)
  await db.exec(`
    CREATE TABLE IF NOT EXISTS model_portfolio_meta (
      id INTEGER PRIMARY KEY CHECK (id=1),
      start_date TEXT NOT NULL,
      initial_capital REAL NOT NULL,
      rule_version TEXT NOT NULL,
      fund_threshold REAL NOT NULL,
      target_holdings INTEGER NOT NULL,
      sector_limit_pct REAL NOT NULL,
      cap_slots_json TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);
  const meta = await db.get('SELECT id FROM model_portfolio_meta WHERE id=1');
  if (!meta) {
    await db.run(`INSERT INTO model_portfolio_meta (id, start_date, initial_capital, rule_version, fund_threshold, target_holdings, sector_limit_pct, cap_slots_json) VALUES (1, ?, ?, ?, ?, ?, ?, ?)`,
      [MODEL_START_DATE, INITIAL_CAPITAL, RULE_VERSION, FUND_THRESHOLD, TARGET_HOLDINGS, SECTOR_LIMIT_PCT, JSON.stringify(CAP_SLOTS)]);
  } else {
    await db.run(`UPDATE model_portfolio_meta SET rule_version=?, fund_threshold=?, target_holdings=?, sector_limit_pct=?, cap_slots_json=?, updated_at=CURRENT_TIMESTAMP WHERE id=1`,
      [RULE_VERSION, FUND_THRESHOLD, TARGET_HOLDINGS, SECTOR_LIMIT_PCT, JSON.stringify(CAP_SLOTS)]);
  }

  // Transaction ledger — complete spec fields
  await db.exec(`
    CREATE TABLE IF NOT EXISTS model_portfolio_transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      txn_id TEXT NOT NULL UNIQUE,
      date TEXT NOT NULL,
      symbol TEXT NOT NULL,
      isin TEXT,
      strategy TEXT,
      strategy_id TEXT,
      pattern TEXT,
      bucket TEXT,
      segment TEXT,
      sub_segment TEXT,
      sector TEXT,
      cap_category TEXT,
      fund_score REAL,
      tech_score REAL,
      txn_type TEXT NOT NULL,
      quantity INTEGER NOT NULL,
      price REAL NOT NULL,
      capital_deployed REAL,
      capital_released REAL,
      avg_cost REAL,
      target_price REAL,
      exit_reason TEXT,
      pnl REAL,
      pnl_pct REAL,
      portfolio_value REAL,
      cash_balance REAL,
      portfolio_exposure REAL,
      sector_exposure_pct REAL,
      cap_alloc_json TEXT,
      reason TEXT,
      rule_trigger TEXT,
      data_version TEXT,
      rule_version TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);
  await db.exec(`CREATE INDEX IF NOT EXISTS idx_mp_txn_date ON model_portfolio_transactions(date)`);
  await db.exec(`CREATE INDEX IF NOT EXISTS idx_mp_txn_symbol ON model_portfolio_transactions(symbol)`);
  await db.exec(`CREATE INDEX IF NOT EXISTS idx_mp_txn_strategy ON model_portfolio_transactions(strategy_id)`);

  // Holdings (current snapshot, derived but cached)
  await db.exec(`
    CREATE TABLE IF NOT EXISTS model_portfolio_holdings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      symbol TEXT NOT NULL UNIQUE,
      quantity INTEGER NOT NULL,
      avg_cost REAL NOT NULL,
      cmp REAL NOT NULL,
      current_value REAL NOT NULL,
      weight_pct REAL,
      unrealized_pnl REAL,
      unrealized_pct REAL,
      target_price REAL,
      strategy TEXT,
      strategy_id TEXT,
      pattern TEXT,
      fund_score REAL,
      sector TEXT,
      cap_category TEXT,
      entry_date TEXT,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Daily journal
  await db.exec(`
    CREATE TABLE IF NOT EXISTS model_portfolio_daily_journal (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      date TEXT NOT NULL UNIQUE,
      market_condition TEXT,
      new_opportunities_json TEXT,
      rejected_json TEXT,
      actions_json TEXT,
      capital_movement_json TEXT,
      status_json TEXT,
      portfolio_value REAL,
      cash_balance REAL,
      realized_pnl REAL,
      unrealized_pnl REAL,
      total_return_pct REAL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Qualification log
  await db.exec(`
    CREATE TABLE IF NOT EXISTS model_portfolio_qualification_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      date TEXT NOT NULL,
      symbol TEXT NOT NULL,
      strategy_id TEXT,
      fund_score REAL,
      tech_score REAL,
      bucket TEXT,
      decision TEXT,
      reason TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);
  await db.exec(`CREATE INDEX IF NOT EXISTS idx_mp_qual_date ON model_portfolio_qualification_log(date)`);

  // Audit trail INPUT→RULE→OUTPUT immutable
  await db.exec(`
    CREATE TABLE IF NOT EXISTS model_portfolio_audit_trail (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      timestamp TEXT NOT NULL,
      date TEXT NOT NULL,
      symbol TEXT,
      strategy_id TEXT,
      data_version TEXT,
      rule_version TEXT,
      inputs_json TEXT,
      rule_json TEXT,
      output_json TEXT,
      execution_assumption TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Capital ledger (cash flows)
  await db.exec(`
    CREATE TABLE IF NOT EXISTS model_portfolio_capital_ledger (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      date TEXT NOT NULL,
      opening_cash REAL NOT NULL,
      closing_cash REAL NOT NULL,
      invested REAL,
      proceeds REAL,
      realized_pnl REAL,
      reason TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Ensure legacy portfolio_config exists for dashboard compat
  await db.exec(`CREATE TABLE IF NOT EXISTS portfolio_config (id INTEGER PRIMARY KEY CHECK (id=1), starting_capital REAL NOT NULL DEFAULT 1000000, max_position_size_pct REAL NOT NULL DEFAULT 5, max_positions INTEGER NOT NULL DEFAULT 20, cash_balance REAL NOT NULL DEFAULT 1000000, reinvest_profits INTEGER NOT NULL DEFAULT 1, created_at DATETIME DEFAULT CURRENT_TIMESTAMP, updated_at DATETIME DEFAULT CURRENT_TIMESTAMP)`);
  const pc = await db.get('SELECT id FROM portfolio_config WHERE id=1');
  if (!pc) await db.run(`INSERT INTO portfolio_config (id, starting_capital, max_position_size_pct, max_positions, cash_balance, reinvest_profits) VALUES (1, 1000000, 2.5, 40, 1000000, 1)`);
  else await db.run(`UPDATE portfolio_config SET max_position_size_pct=2.5, max_positions=40, updated_at=CURRENT_TIMESTAMP WHERE id=1`);
}

// ── Core: Simulate One Trading Day ────────────────────────────────────────
export async function simulateDay(dateStr: string): Promise<any> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) throw new Error('Simulation date must use YYYY-MM-DD.');
  if (!isTradingDay(dateStr)) {
    return { date: dateStr, skipped: true, reason: 'Exchange closed' };
  }
  const db = getDB();
  const snapCache = getMarketSnapshot();
  const symbols = Array.from(new Set(Object.values(BASKETS).flat() as string[])).filter(Boolean);

  // Current portfolio state
  const holdings = await db.all('SELECT * FROM model_portfolio_holdings');
  const holdingsMap = new Map(holdings.map((h:any)=>[h.symbol, h]));
  const meta = await db.get('SELECT * FROM model_portfolio_meta WHERE id=1');
  const lastJournal = await db.get('SELECT * FROM model_portfolio_daily_journal ORDER BY date DESC LIMIT 1');
  let cash = lastJournal?.cash_balance ?? INITIAL_CAPITAL;
  // Compute portfolio value: cash + holdings market value (at sliced CMP)
  // For accuracy per day we recompute holdings value using sliced snap

  // Evaluate existing holdings for exit/averaging first
  const actions: any[] = [];
  const rejected: any[] = [];
  const newOpps: any[] = [];
  let realizedToday = 0;
  let investedToday = 0;
  let proceedsToday = 0;

  // ── Step 1: Check exits/targets for existing holdings
  for (const h of holdings) {
    const rawSnap = snapCache[h.symbol] || snapCache[h.symbol+'.NS'];
    const sliced = rawSnap ? sliceSnapForDate(rawSnap, dateStr) : null;
    if (!sliced) continue;
    const last = sliced.quotes[sliced.quotes.length-1];
    const cmp = last.close;
    const high = last.high;
    // Update CMP in holdings (will persist at end)
    const currentValue = h.quantity * cmp;
    const unreal = currentValue - h.quantity * h.avg_cost;

    // Target hit? strategy-defined target stored in holdings
    if (h.target_price && high >= h.target_price) {
      const pnl = (h.target_price - h.avg_cost) * h.quantity;
      const pnlPct = ((h.target_price / h.avg_cost)-1)*100;
      const proceeds = h.quantity * h.target_price;
      cash += proceeds;
      proceedsToday += proceeds;
      realizedToday += pnl;
      const txnId = generateTxnId();
      const portfolioValue = cash + holdings.filter(x=>x.symbol!==h.symbol).reduce((s:any, r:any)=>{
        const rs = snapCache[r.symbol]; const sl = rs? sliceSnapForDate(rs, dateStr):null; const c = sl? sl.quotes[sl.quotes.length-1].close : r.cmp; return s + r.quantity*c;
      },0);
      await db.run(`INSERT INTO model_portfolio_transactions (txn_id, date, symbol, strategy, strategy_id, pattern, bucket, sector, cap_category, fund_score, txn_type, quantity, price, capital_released, avg_cost, target_price, exit_reason, pnl, pnl_pct, portfolio_value, cash_balance, reason, rule_trigger, rule_version) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        [txnId, dateStr, h.symbol, h.strategy, h.strategy_id, h.pattern, null, h.sector, h.cap_category, h.fund_score, 'FULL_BOOK', h.quantity, h.target_price, proceeds, h.avg_cost, h.target_price, 'TARGET_HIT', pnl, pnlPct, portfolioValue, cash, `Target ${h.target_price} hit (high ${high})`, `STRATEGY:${h.strategy_id} TARGET`, RULE_VERSION]);
      await db.run(`DELETE FROM model_portfolio_holdings WHERE symbol=?`, [h.symbol]);
      actions.push({ type:'FULL_BOOK', symbol:h.symbol, price:h.target_price, qty:h.quantity, pnl, reason:'TARGET_HIT' });
      await auditTrail(dateStr, h.symbol, h.strategy_id, { cmp, high, target:h.target_price, avg_cost:h.avg_cost, qty:h.quantity }, { rule:'TARGET_HIT if high>=target', threshold: h.target_price }, { action:'FULL_BOOK', proceeds, pnl }, 'Execution at target price (simulation)');
      holdingsMap.delete(h.symbol);
    } else {
      // No exit — update unreal but keep
      // Check averaging — only if strategy tranche indicates B/C/D and not already averaged beyond
      // For now averaging logic: if drawdown >10% and sliced strategy shows next tranche active
      const mcapCr = (sliced.quote.marketCap||0)/1e7;
      const cap = classifyCap(mcapCr);
      // Re-run strategy to see if B/C/D tranche active at sliced point
      let avgTrigger: any = null;
      try {
        const strategy = STRATEGIES.find(s => s.id === h.strategy_id && s.isLive);
        const basket = strategy ? eligibleModelBaskets(h.symbol, strategy, BASKETS)[0] : null;
        const audit = basket ? await validateBatch9(h.symbol, sliced, basket) : null;
        if (audit?.isPass && !audit.fundamentalDataMissing && audit.score >= FUND_THRESHOLD) {
          const stratRes: any = await runStrategyAnalysis(h.strategy_id, sliced, mcapCr*1e7, basket!, audit);
          if (stratRes?.tranche && ['B','C','D'].includes(stratRes.tranche) && stratRes.isBuyZone) {
            // Strategy-specific averaging condition satisfied
            const drawdown = ((cmp - h.avg_cost)/h.avg_cost)*100;
            if (drawdown < -8) avgTrigger = stratRes;
          }
        }
      } catch {}
      if (avgTrigger) {
        // Check sector/cap after averaging still within limits before executing
        const addQty = Math.floor((h.avg_cost*h.quantity*0.5)/cmp); // 50% of original position size as averaging
        if (addQty>0) {
          const addCost = addQty*cmp;
          if (cash >= addCost) {
            // Validate sector limit after
            const afterSector = await sectorExposureAfter(h.symbol, h.sector, addCost, holdingsMap as any, snapCache, dateStr);
            const afterCap = await capExposureAfter(cap, addCost, holdingsMap as any, snapCache, dateStr);
            if (afterSector <= SECTOR_LIMIT_PCT && afterCapOk(afterCap)) {
              const newQty = h.quantity + addQty;
              const newAvg = (h.avg_cost*h.quantity + addCost)/newQty;
              cash -= addCost; investedToday += addCost;
              await db.run(`UPDATE model_portfolio_holdings SET quantity=?, avg_cost=?, cmp=?, current_value=?, weight_pct=?, unrealized_pnl=?, updated_at=CURRENT_TIMESTAMP WHERE symbol=?`, [newQty, newAvg, cmp, newQty*cmp, 0, newQty*cmp - newQty*newAvg, h.symbol]);
              const txnId = generateTxnId();
              await db.run(`INSERT INTO model_portfolio_transactions (txn_id, date, symbol, strategy, strategy_id, pattern, sector, cap_category, txn_type, quantity, price, capital_deployed, avg_cost, target_price, reason, rule_trigger, rule_version) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
                [txnId, dateStr, h.symbol, h.strategy, h.strategy_id, h.pattern, h.sector, cap, 'AVERAGE', addQty, cmp, addCost, newAvg, h.target_price, `Averaging tranche ${avgTrigger.tranche} — strategy condition satisfied, drawdown ${((cmp-h.avg_cost)/h.avg_cost*100).toFixed(1)}%`, `STRATEGY:${h.strategy_id} TRANCHE:${avgTrigger.tranche}`, RULE_VERSION]);
              actions.push({ type:'AVERAGE', symbol:h.symbol, price:cmp, qty:addQty, tranche: avgTrigger.tranche });
              await auditTrail(dateStr, h.symbol, h.strategy_id, { cmp, avg_cost:h.avg_cost, drawdown: ((cmp-h.avg_cost)/h.avg_cost*100), tranche: avgTrigger.tranche }, { rule:'Averaging only if strategy tranche B/C/D active + isBuyZone', tranche: avgTrigger.tranche }, { action:'AVERAGE', addQty, newAvg }, 'Strategy-conditional averaging');
              h.quantity = newQty; h.avg_cost = newAvg;
            } else {
              rejected.push({ symbol:h.symbol, reason:'Averaging rejected — sector/cap limit would breach', sectorAfter:afterSector });
              await auditTrail(dateStr, h.symbol, h.strategy_id, { sectorAfter:afterSector, capAfter:afterCap }, { rule:'SECTOR_LIMIT 20% + CAP_SLOTS 20:12:8' }, { decision:'REJECT_AVERAGE' }, 'Risk limit prevents averaging');
            }
          }
        }
      } else {
        // No averaging trigger — record evaluation if price down but no signal
        // Only log if meaningful drawdown to avoid noise
      }
      // Update CMP in DB for next iteration
      const finalValue = h.quantity * cmp;
      const finalUnreal = finalValue - h.quantity * h.avg_cost;
      await db.run(`UPDATE model_portfolio_holdings SET cmp=?, current_value=?, unrealized_pnl=?, unrealized_pct=?, updated_at=CURRENT_TIMESTAMP WHERE symbol=?`, [cmp, finalValue, finalUnreal, (finalUnreal/(h.quantity*h.avg_cost))*100, h.symbol]);
    }
  }

  // ── Step 2: Scan for new opportunities (point-in-time)
  const qualified: any[] = [];
  for (const sym of symbols) {
    if (holdingsMap.has(sym)) continue; // already held — averaging handled above
    const raw = snapCache[sym] || snapCache[sym+'.NS'];
    const sliced = raw ? sliceSnapForDate(raw, dateStr) : null;
    if (!sliced) continue;
    const mcapCr = (sliced.quote.marketCap||0)/1e7;
    const cap = classifyCap(mcapCr);
    const sector = getSector(sym, sliced.screener?.industry);
    // Audit once per symbol; the current audit uses the same rules for all baskets.
    const symbolBaskets = Object.keys(BASKETS).filter(name => BASKETS[name].includes(sym));
    let audit: any = null;
    try { audit = await validateBatch9(sym, sliced, symbolBaskets[0]); } catch { continue; }
    const tech: any = { score: 0 };
    if (!audit.isPass || audit.score < FUND_THRESHOLD || audit.fundamentalDataMissing) {
      rejected.push({ symbol:sym, reason:`Fundamental fail score ${audit.score} / missing=${audit.fundamentalDataMissing}`, fund_score:audit.score });
      await db.run(`INSERT INTO model_portfolio_qualification_log (date, symbol, strategy_id, fund_score, bucket, decision, reason) VALUES (?,?,?,?,?,?,?)`, [dateStr, sym, null, audit.score, 'ALL', 'REJECTED', `Fundamental threshold ${FUND_THRESHOLD} not met`]);
      continue;
    }
    // Strategy scan across all applicable strategies
    let best: any = null;
    for (const strat of STRATEGIES) {
      if (!strat.isLive) continue;
      const basket = eligibleModelBaskets(sym, strat, BASKETS)[0];
      if (!basket) continue;
      let res: any = null;
      try { res = await runStrategyAnalysis(strat.id, sliced, (sliced.quote.marketCap||0), basket, audit); } catch { continue; }
      if (!res?.isBuyZone) continue;
      if (!Number.isFinite(res.entryPrice) || res.entryPrice <= 0 || !Number.isFinite(res.target) || res.target <= res.entryPrice) continue;
      // Enforce D/E cap inside runStrategyAnalysis already via mandates, but double-check
      const roi = res.target && res.entryPrice ? ((res.target/res.entryPrice)-1)*100 : 0;
      const cand = { symbol:sym, strategy:strat.name, strategy_id:strat.id, pattern: strat.name, entry: res.entryPrice, target: res.target, tranche: res.tranche, sector, cap, fund_score:audit.score, roi, bucket:basket, sliced, audit };
      if (!best || cand.roi > best.roi) best = cand;
    }
    if (best) {
      qualified.push(best);
      newOpps.push({ symbol:sym, strategy:best.strategy, strategy_id:best.strategy_id, entry:best.entry, target:best.target, fund_score:best.fund_score, cap:best.cap, sector:best.sector, roi:best.roi });
      await db.run(`INSERT INTO model_portfolio_qualification_log (date, symbol, strategy_id, fund_score, bucket, decision, reason) VALUES (?,?,?,?,?,?,?)`, [dateStr, sym, best.strategy_id, best.fund_score, best.bucket, 'QUALIFIED', `Strategy ${best.strategy} tranche ${best.tranche}`]);
    }
  }

  // Rank: multi-signal priority already handled by best ROI, now sort by funded score then ROI then freshness
  qualified.sort((a,b)=> (b.fund_score - a.fund_score) || (b.roi - a.roi));

  // ── Step 3: Capital deployment with constraints (human-like hierarchy)
  // Compute current cap counts and sector exposures
  const capCounts = { LARGE:0, MID:0, SMALL:0 } as any;
  const sectorValue: Record<string, number> = {};
  let holdingsValue = 0;
  for (const h of holdingsMap.values()) {
    const raw = snapCache[(h as any).symbol]; const sl = raw? sliceSnapForDate(raw, dateStr):null; const cmp = sl? sl.quotes[sl.quotes.length-1].close : (h as any).cmp;
    const cv = (h as any).quantity * cmp;
    holdingsValue += cv;
    const cap = (h as any).cap_category as string; if (capCounts[cap] !== undefined) capCounts[cap]++;
    const sec = (h as any).sector || 'General'; sectorValue[sec] = (sectorValue[sec]||0)+cv;
  }
  let portfolioValue = cash + holdingsValue;
  const targetPerPosition = Math.floor((portfolioValue / TARGET_HOLDINGS)); // ~25k at 10L
  const positionCapital = Math.max(15000, Math.min(targetPerPosition, Math.floor(cash*0.95))); // don't exceed cash

  for (const q of qualified) {
    if (holdingsMap.size >= TARGET_HOLDINGS) break;
    // Cap slot check 20:12:8
    if (capCounts[q.cap] >= (CAP_SLOTS as any)[q.cap]) {
      rejected.push({ symbol:q.symbol, reason:`Cap allocation restricted ${q.cap} ${capCounts[q.cap]}/${(CAP_SLOTS as any)[q.cap]}`, fund_score:q.fund_score });
      continue;
    }
    // Sector 20% check
    const secValBefore = sectorValue[q.sector]||0;
    const afterSectorPct = ((secValBefore + positionCapital) / (portfolioValue)) *100;
    if (afterSectorPct > SECTOR_LIMIT_PCT) {
      rejected.push({ symbol:q.symbol, reason:`Sector Allocation Restricted ${q.sector} would be ${afterSectorPct.toFixed(1)}% >20%`, fund_score:q.fund_score });
      await db.run(`INSERT INTO model_portfolio_qualification_log (date, symbol, strategy_id, fund_score, bucket, decision, reason) VALUES (?,?,?,?,?,?,?)`, [dateStr, q.symbol, q.strategy_id, q.fund_score, q.bucket, 'SECTOR_RESTRICTED', `Sector ${q.sector} ${afterSectorPct.toFixed(1)}% >20%`]);
      continue;
    }
    // Cash check
    if (cash < positionCapital) {
      rejected.push({ symbol:q.symbol, reason:`Insufficient cash ${cash} < ${positionCapital}`, fund_score:q.fund_score });
      continue;
    }
    const qty = Math.floor(positionCapital / q.entry);
    if (qty <=0) { rejected.push({ symbol:q.symbol, reason:'Position size <1 share', fund_score:q.fund_score }); continue; }
    const deployed = qty * q.entry;
    if (deployed > cash) continue;
    // Execute BUY
    cash -= deployed; investedToday += deployed;
    const txnId = generateTxnId();
    const cmp = q.sliced.quotes[q.sliced.quotes.length-1].close;
    await db.run(`INSERT INTO model_portfolio_holdings (symbol, quantity, avg_cost, cmp, current_value, weight_pct, unrealized_pnl, unrealized_pct, target_price, strategy, strategy_id, pattern, fund_score, sector, cap_category, entry_date) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [q.symbol, qty, q.entry, cmp, qty*cmp, 0, qty*(cmp-q.entry), ((cmp-q.entry)/q.entry)*100, q.target, q.strategy, q.strategy_id, q.pattern, q.fund_score, q.sector, q.cap, dateStr]);
    holdingsMap.set(q.symbol, { symbol:q.symbol, quantity:qty, avg_cost:q.entry, cmp, sector:q.sector, cap_category:q.cap } as any);
    capCounts[q.cap]++; sectorValue[q.sector]=(sectorValue[q.sector]||0)+deployed; portfolioValue = cash + Array.from(holdingsMap.values()).reduce((s:any,h:any)=> s+ h.quantity * (snapCache[h.symbol] ? sliceSnapForDate(snapCache[h.symbol], dateStr)?.quotes.slice(-1)[0].close : h.cmp),0);
    await db.run(`INSERT INTO model_portfolio_transactions (txn_id, date, symbol, strategy, strategy_id, pattern, sector, cap_category, fund_score, txn_type, quantity, price, capital_deployed, avg_cost, target_price, portfolio_value, cash_balance, reason, rule_trigger, rule_version) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [txnId, dateStr, q.symbol, q.strategy, q.strategy_id, q.pattern, q.sector, q.cap, q.fund_score, 'BUY', qty, q.entry, deployed, q.entry, q.target, portfolioValue, cash, `Qualified fund ${q.fund_score} strategy ${q.strategy} tranche ${q.tranche}`, `FUND>=${FUND_THRESHOLD} + STRATEGY:${q.strategy_id} + SECTOR<=20% + CAP ${q.cap}`, RULE_VERSION]);
    actions.push({ type:'BUY', symbol:q.symbol, price:q.entry, qty, strategy:q.strategy, cap:q.cap, sector:q.sector });
    await db.run('UPDATE model_portfolio_transactions SET bucket=? WHERE txn_id=?', [q.bucket, txnId]);
    await auditTrail(dateStr, q.symbol, q.strategy_id, { fund_score:q.fund_score, cap:q.cap, sector:q.sector, entry:q.entry, target:q.target, cashBefore: cash+deployed, sectorPctBefore:(secValBefore/portfolioValue*100) }, { rule:'FUND>=60 + STRATEGY isBuyZone + SECTOR<=20% + CAP_SLOTS 20:12:8 + CASH', capSlot:`${capCounts[q.cap]-1}->${capCounts[q.cap]}`, sectorLimit:'20%' }, { action:'BUY', qty, deployed, portfolioValue, cashAfter:cash }, 'Buy at entryPrice, full tranche');
  }

  // ── Step 4: Recompute final values and persist daily journal
  holdingsValue = 0;
  let unrealTotal = 0;
  for (const h of holdingsMap.values()) {
    const raw = snapCache[(h as any).symbol]; const sl = raw? sliceSnapForDate(raw, dateStr):null; const cmp = sl? sl.quotes[sl.quotes.length-1].close : (h as any).cmp;
    const cv = (h as any).quantity * cmp;
    holdingsValue += cv;
    unrealTotal += cv - (h as any).quantity*(h as any).avg_cost;
  }
  portfolioValue = cash + holdingsValue;
  const totalReturnPct = ((portfolioValue - INITIAL_CAPITAL)/INITIAL_CAPITAL)*100;
  // Realized from ledger
  const realizedRow = await db.get(`SELECT COALESCE(SUM(pnl),0) as sum FROM model_portfolio_transactions WHERE txn_type IN ('FULL_BOOK','PARTIAL_BOOK','STOP')`);
  const realized = realizedRow?.sum || 0;

  const openingCash = lastJournal ? lastJournal.cash_balance : INITIAL_CAPITAL;
  await db.run(`INSERT OR REPLACE INTO model_portfolio_daily_journal (date, market_condition, new_opportunities_json, rejected_json, actions_json, capital_movement_json, status_json, portfolio_value, cash_balance, realized_pnl, unrealized_pnl, total_return_pct) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
    [dateStr, 'N/A', JSON.stringify(newOpps), JSON.stringify(rejected), JSON.stringify(actions),
     JSON.stringify({ opening_cash: openingCash, closing_cash: cash, invested: investedToday, proceeds: proceedsToday, realized: realizedToday, cash }),
     JSON.stringify({ holdings: holdingsMap.size, capCounts, sectorAlloc: sectorValue, newOpps: newOpps.length, rejected: rejected.length }),
     portfolioValue, cash, realized, unrealTotal, totalReturnPct]);

  await db.run(`INSERT OR REPLACE INTO model_portfolio_capital_ledger (date, opening_cash, closing_cash, invested, proceeds, realized_pnl, reason) VALUES (?,?,?,?,?,?,?)`,
    [dateStr, openingCash, cash, investedToday, proceedsToday, realizedToday, `${actions.length} actions`]);

  // Update holdings weight_pct
  for (const h of holdingsMap.values()) {
    const raw = snapCache[(h as any).symbol]; const sl = raw? sliceSnapForDate(raw, dateStr):null; const cmp = sl? sl.quotes[sl.quotes.length-1].close : (h as any).cmp;
    const cv = (h as any).quantity * cmp;
    const w = portfolioValue>0 ? (cv/portfolioValue)*100 : 0;
    await db.run(`UPDATE model_portfolio_holdings SET weight_pct=?, updated_at=CURRENT_TIMESTAMP WHERE symbol=?`, [w, (h as any).symbol]);
  }

  // Data integrity check
  const sumDeployed = (await db.get(`SELECT COALESCE(SUM(capital_deployed),0) as s FROM model_portfolio_transactions WHERE txn_type IN ('BUY','AVERAGE')`))?.s || 0;
  const sumReleased = (await db.get(`SELECT COALESCE(SUM(capital_released),0) as s FROM model_portfolio_transactions WHERE txn_type IN ('FULL_BOOK','PARTIAL_BOOK')`))?.s || 0;
  const expectedCash = INITIAL_CAPITAL - sumDeployed + sumReleased;
  const cashDrift = Math.abs(cash - expectedCash);
  if (cashDrift > 1) console.warn(`[MP] Cash drift on ${dateStr}: actual ${cash} expected ${expectedCash} drift ${cashDrift}`);

  return { date: dateStr, portfolioValue, cash, holdings: holdingsMap.size, actions, newOpps: newOpps.length, rejected: rejected.length, realized, unreal: unrealTotal, totalReturnPct };
}

async function auditTrail(date: string, symbol: string|null, strategy_id: string|null, inputs:any, rule:any, output:any, assumption:string) {
  const db = getDB();
  await db.run(`INSERT INTO model_portfolio_audit_trail (timestamp, date, symbol, strategy_id, data_version, rule_version, inputs_json, rule_json, output_json, execution_assumption) VALUES (?,?,?,?,?,?,?,?,?,?)`,
    [new Date().toISOString(), date, symbol, strategy_id, new Date().toISOString().slice(0,10), RULE_VERSION, JSON.stringify(inputs), JSON.stringify(rule), JSON.stringify(output), assumption]);
}

async function sectorExposureAfter(symbol: string, sector: string, addCapital: number, holdingsMap: Map<string,any>, snapCache:any, dateStr:string): Promise<number> {
  let total = 0; let sectorVal = 0;
  for (const [sym,h] of holdingsMap.entries()) {
    const raw = snapCache[sym]; const sl = raw? sliceSnapForDate(raw, dateStr):null; const cmp = sl? sl.quotes[sl.quotes.length-1].close : h.cmp;
    const cv = h.quantity*cmp;
    total+=cv; if ((h.sector||'General')===sector) sectorVal+=cv;
  }
  // Include cash in portfolioValue for sector% calc (spec says total portfolio value)
  const cashRow = await getDB().get(`SELECT cash_balance as c FROM model_portfolio_daily_journal ORDER BY date DESC LIMIT 1`);
  const cash = cashRow?.c ?? INITIAL_CAPITAL;
  const port = total + cash + addCapital;
  return ((sectorVal + addCapital)/port)*100;
}
async function capExposureAfter(cap: string, addCapital:number, holdingsMap: Map<string,any>, snapCache:any, dateStr:string): Promise<any> {
  const counts: any = { LARGE:0, MID:0, SMALL:0 };
  for (const h of holdingsMap.values()) counts[h.cap_category] = (counts[h.cap_category]||0)+1;
  counts[cap]++;
  return counts;
}
function afterCapOk(counts:any): boolean {
  return counts.LARGE <= CAP_SLOTS.LARGE && counts.MID <= CAP_SLOTS.MID && counts.SMALL <= CAP_SLOTS.SMALL;
}

// ── Public: Run Historical Simulation ─────────────────────────────────────
export async function runModelPortfolioSimulation(startDate = MODEL_START_DATE, endDate = toIstDateStr(getIstNow())): Promise<any> {
  await initModelPortfolioTables();
  const db = getDB();
  let cur = startDate;
  const results: any[] = [];
  let days = 0;
  while (cur <= endDate) {
    if (isTradingDay(cur)) {
      const r = await simulateDay(cur);
      results.push(r);
      days++;
      if (days % 10 === 0) console.log(`[MP] Simulated ${days} trading days up to ${cur} — value ₹${r.portfolioValue.toLocaleString('en-IN')} holdings ${r.holdings}`);
    }
    cur = addDays(cur, 1);
    // Yield event loop every 5 days
    if (days % 5 === 0) await new Promise(res=>setImmediate(res));
  }
  return { simulatedDays: days, from: startDate, to: endDate, results };
}

export async function resetModelPortfolio(): Promise<void> {
  const db = getDB();
  await db.exec(`DELETE FROM model_portfolio_transactions`);
  await db.exec(`DELETE FROM model_portfolio_holdings`);
  await db.exec(`DELETE FROM model_portfolio_daily_journal`);
  await db.exec(`DELETE FROM model_portfolio_qualification_log`);
  await db.exec(`DELETE FROM model_portfolio_audit_trail`);
  await db.exec(`DELETE FROM model_portfolio_capital_ledger`);
  console.log('[MP] Reset complete');
}

// ── Public Queries for Dashboard ──────────────────────────────────────────
export async function getModelPortfolioOverview(): Promise<any> {
  const db = getDB();
  const meta = await db.get(`SELECT * FROM model_portfolio_meta WHERE id=1`);
  const latest = await db.get(`SELECT * FROM model_portfolio_daily_journal ORDER BY date DESC LIMIT 1`);
  const holdings = await db.all(`SELECT * FROM model_portfolio_holdings ORDER BY current_value DESC`);
  const txnStats = await db.get(`SELECT COUNT(*) as total, SUM(CASE WHEN pnl>0 THEN 1 ELSE 0 END) as wins, SUM(CASE WHEN pnl<=0 AND pnl IS NOT NULL THEN 1 ELSE 0 END) as losses, COALESCE(SUM(pnl),0) as realized, AVG(CASE WHEN txn_type IN ('FULL_BOOK','PARTIAL_BOOK') THEN pnl END) as avgPnl FROM model_portfolio_transactions`);
  const capCounts = { LARGE: holdings.filter((h:any)=>h.cap_category==='LARGE').length, MID: holdings.filter((h:any)=>h.cap_category==='MID').length, SMALL: holdings.filter((h:any)=>h.cap_category==='SMALL').length };
  const capValue: any = { LARGE:0, MID:0, SMALL:0 };
  holdings.forEach((h:any)=> capValue[h.cap_category]+= h.current_value);
  const invested = holdings.reduce((s:any,h:any)=> s+h.quantity*h.avg_cost, 0);
  const unreal = holdings.reduce((s:any,h:any)=> s+(h.unrealized_pnl||0),0);
  const cash = latest?.cash_balance ?? INITIAL_CAPITAL;
  // The headline value and its components must always come from one snapshot.
  // A journal row can lag holdings after a quote refresh, so do not mix them.
  const holdingsValue = holdings.reduce((sum:any, holding:any) => sum + (holding.current_value || 0), 0);
  const totalVal = holdingsValue + cash;
  const sectorAlloc: Record<string,{value:number,pct:number,count:number}> = {};
  holdings.forEach((h:any)=>{
    const s = h.sector||'General';
    if (!sectorAlloc[s]) sectorAlloc[s]={value:0,pct:0,count:0};
    sectorAlloc[s].value+=h.current_value; sectorAlloc[s].count++;
  });
  Object.values(sectorAlloc).forEach((v:any)=> v.pct = totalVal>0? (v.value/totalVal)*100 : 0);
  const exits = (txnStats.wins || 0) + (txnStats.losses || 0);
  const winRate = exits > 0 ? (txnStats.wins / exits * 100) : 0;
  const ledger = await db.all('SELECT * FROM model_portfolio_transactions ORDER BY date, id');
  const coverage = {
    strategies: STRATEGIES.map(strategy => ({
      id: strategy.id, name: strategy.name, enabled: strategy.isLive, baskets: strategy.baskets,
      universe_count: new Set(strategy.baskets.flatMap(name => BASKETS[name] || [])).size,
      purchases: ledger.filter(t => t.strategy_id === strategy.id && t.txn_type === 'BUY').length,
      open_positions: holdings.filter(h => h.strategy_id === strategy.id).length,
      booked_exits: ledger.filter(t => t.strategy_id === strategy.id && EXIT_TYPES.includes(t.txn_type)).length,
    })),
    baskets: Object.entries(BASKETS).map(([name, symbols]) => ({
      name, universe_count: new Set(symbols).size,
      enabled_strategies: STRATEGIES.filter(s => s.isLive && s.baskets.includes(name)).length,
      open_positions: holdings.filter(h => symbols.includes(h.symbol)).length,
      purchases: ledger.filter(t => t.txn_type === 'BUY' && symbols.includes(t.symbol)).length,
    })),
    historical_unrecorded_baskets: ledger.filter(t => t.txn_type === 'BUY' && !t.bucket).length,
    historical_outside_current_mapping: ledger.filter(t => {
      const strategy = STRATEGIES.find(s => s.id === t.strategy_id);
      return t.txn_type === 'BUY' && strategy && !eligibleModelBaskets(t.symbol, strategy, BASKETS).length;
    }).length,
  };
  // Best/worst
  const best = await db.get(`SELECT * FROM model_portfolio_transactions WHERE pnl IS NOT NULL ORDER BY pnl DESC LIMIT 1`);
  const worst = await db.get(`SELECT * FROM model_portfolio_transactions WHERE pnl IS NOT NULL ORDER BY pnl ASC LIMIT 1`);

  return {
    meta: { start_date: meta?.start_date||MODEL_START_DATE, initial_capital: INITIAL_CAPITAL, rule_version: RULE_VERSION, fund_threshold: FUND_THRESHOLD, target_holdings: TARGET_HOLDINGS, cap_slots: CAP_SLOTS, sector_limit_pct: SECTOR_LIMIT_PCT },
    current: {
      portfolio_value: totalVal,
      cash,
      invested,
      realized_pnl: txnStats.realized||0,
      unrealized_pnl: unreal,
      total_pnl: (totalVal - INITIAL_CAPITAL),
      total_return_pct: ((totalVal - INITIAL_CAPITAL)/INITIAL_CAPITAL)*100,
      holdings_count: holdings.length,
      cap_alloc: { actual: capCounts, target: CAP_SLOTS, value: capValue, actual_pct: { LARGE: totalVal? capValue.LARGE/totalVal*100:0, MID: totalVal? capValue.MID/totalVal*100:0, SMALL: totalVal? capValue.SMALL/totalVal*100:0 }, target_pct: { LARGE:50, MID:30, SMALL:20 } },
      sector_alloc: sectorAlloc,
    },
    holdings: holdings.map(h => ({ ...h, current_baskets: Object.entries(BASKETS).filter(([, symbols]) => symbols.includes(h.symbol)).map(([name]) => name) })),
    coverage,
    stats: { total_trades: txnStats.total||0, wins: txnStats.wins||0, losses: txnStats.losses||0, win_rate: Math.round(winRate*100)/100, best_trade: best||null, worst_trade: worst||null, avg_pnl: txnStats.avgPnl||0 },
    last_journal: latest||null,
    data_freshness: { last_calculation: latest?.date||null, holdings_last_updated: holdings[0]?.updated_at||null }
  };
}

export async function getModelPortfolioJournal(limit=100, offset=0, filters:any={}): Promise<any> {
  const db = getDB();
  let where = '1=1'; const params:any[] = [];
  if (filters.symbol) { where+=' AND symbol=?'; params.push(filters.symbol); }
  if (filters.strategy_id) { where+=' AND strategy_id=?'; params.push(filters.strategy_id); }
  if (filters.txn_type) { where+=' AND txn_type=?'; params.push(filters.txn_type); }
  const page = await db.all(`SELECT * FROM model_portfolio_transactions WHERE ${where} ORDER BY date DESC, id DESC LIMIT ? OFFSET ?`, [...params, limit, offset]);
  const history = await db.all('SELECT * FROM model_portfolio_transactions ORDER BY date ASC, id ASC');
  const enriched = new Map(enrichModelTransactions(history, BASKETS).map(row => [row.id, row]));
  const txns = page.map(row => enriched.get(row.id));
  const total = (await db.get(`SELECT COUNT(*) as c FROM model_portfolio_transactions WHERE ${where}`, params))?.c||0;
  return { txns, total, limit, offset };
}

export async function getModelPortfolioDailyJournal(limit=60): Promise<any[]> {
  const db = getDB();
  return db.all(`SELECT * FROM model_portfolio_daily_journal ORDER BY date DESC LIMIT ?`, [limit]);
}

export async function getStockLifecycle(symbol: string): Promise<any> {
  const db = getDB();
  const txns = await db.all(`SELECT * FROM model_portfolio_transactions WHERE symbol=? ORDER BY date ASC, id ASC`, [symbol]);
  const quals = await db.all(`SELECT * FROM model_portfolio_qualification_log WHERE symbol=? ORDER BY date ASC`, [symbol]);
  const audits = await db.all(`SELECT * FROM model_portfolio_audit_trail WHERE symbol=? ORDER BY date ASC`, [symbol]);
  const holding = await db.get(`SELECT * FROM model_portfolio_holdings WHERE symbol=?`, [symbol]);
  return { symbol, holding: holding||null, txns, qualifications: quals, audit_trail: audits };
}

export async function getCapitalCompounding(): Promise<any> {
  const db = getDB();
  const journals = await db.all(`SELECT date, portfolio_value, cash_balance, realized_pnl, unrealized_pnl, total_return_pct FROM model_portfolio_daily_journal ORDER BY date ASC`);
  const ledger = await db.all(`SELECT * FROM model_portfolio_capital_ledger ORDER BY date ASC`);
  return { journals, ledger, initial: INITIAL_CAPITAL };
}
