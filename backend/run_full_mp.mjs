import { initDB } from './dist/db.js';
import { initSnapshotCache } from './dist/screener.js';
import { initModelPortfolioTables, simulateDay } from './dist/services/modelPortfolioEngine.js';

const db = await initDB();
await initModelPortfolioTables();
console.log('Tables ready');
await initSnapshotCache();
console.log('Snapshot loaded', new Date().toISOString());
import { getMarketSnapshot } from './dist/screener.js';
console.log('Symbols', Object.keys(getMarketSnapshot()).length);

// Continue from last simulated date
import { getDB as getDb2 } from './dist/db.js';
const last = await getDb2().get('SELECT date FROM model_portfolio_daily_journal ORDER BY date DESC LIMIT 1');
console.log('Last journal date', last?.date);
let cur = last?.date ? (()=>{ const d=new Date(last.date+'T00:00:00+05:30'); d.setDate(d.getDate()+1); return d.toLocaleDateString('en-CA',{timeZone:'Asia/Kolkata'}); })() : '2026-04-08';
const end = new Date().toLocaleDateString('en-CA', {timeZone:'Asia/Kolkata'});
console.log(`Continuing ${cur} -> ${end}`);

let days=0;
while (cur <= end && days < 120) {
  const d = new Date(cur+'T00:00:00+05:30');
  const day = d.getDay();
  if (day!==0 && day!==6) {
    console.log(`[${new Date().toISOString()}] Simulating ${cur} (${days+1})`);
    try {
      const r = await simulateDay(cur);
      console.log(`  -> value ₹${Math.round(r.portfolioValue)} holdings ${r.holdings} actions ${r.actions.length} newOpps ${r.newOpps}`);
      if (r.actions.length) console.log('     actions', JSON.stringify(r.actions.slice(0,2)));
    } catch(e){ console.error('  failed', e.message); }
    days++;
    await new Promise(res=>setImmediate(res));
  }
  const nd = new Date(cur+'T00:00:00+05:30'); nd.setDate(nd.getDate()+1);
  cur = nd.toLocaleDateString('en-CA',{timeZone:'Asia/Kolkata'});
}
console.log('Done days', days);
const overview = await (await import('./dist/services/modelPortfolioEngine.js')).getModelPortfolioOverview();
console.log('FINAL', JSON.stringify(overview.current,null,2));
