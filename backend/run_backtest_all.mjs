
import { backtestAllStrategies } from './src/services/backtestEngine.js';
import fs from 'fs';

const snapshot = JSON.parse(fs.readFileSync('market_snapshot.json', 'utf-8'));
const allResults = {};

for (const [symbol, stockData] of Object.entries(snapshot)) {
  const fullQuotes = stockData.quotes;
  const screenerData = stockData.screener;
  
  if (!fullQuotes || fullQuotes.length < 200) continue;
  
  const btResults = backtestAllStrategies(fullQuotes, screenerData);
  allResults[symbol] = btResults;
}

// Output summary only
const summary = {};
for (const [symbol, strategies] of Object.entries(allResults)) {
  summary[symbol] = {};
  for (const [stratId, result] of Object.entries(strategies)) {
    summary[symbol][stratId] = {
      totalTrades: result.totalTrades,
      wins: result.wins,
      losses: result.losses,
      winRate: result.winRate,
      avgRoi: result.avgRoi,
      avgDays: result.avgDays,
    };
  }
}

fs.writeFileSync('backtest_summary.json', JSON.stringify(summary, null, 2));
console.log(`Done. Processed ${Object.keys(summary).length} stocks.`);
