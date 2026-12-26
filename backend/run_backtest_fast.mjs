
import { backtestAllStrategies } from './src/services/backtestEngine.js';
import fs from 'fs';

const snapshot = JSON.parse(fs.readFileSync('market_snapshot.json', 'utf-8'));
const symbols = Object.keys(snapshot);
console.log(`Starting backtest for ${symbols.length} stocks...`);

const allResults = {};
const startTime = Date.now();

for (let i = 0; i < symbols.length; i++) {
  const symbol = symbols[i];
  const stockData = snapshot[symbol];
  const fullQuotes = stockData.quotes;
  const screenerData = stockData.screener;
  
  if (!fullQuotes || fullQuotes.length < 200) {
    console.log(`[${i+1}/${symbols.length}] ${symbol}: Skipped (insufficient data)`);
    continue;
  }
  
  try {
    const btResults = backtestAllStrategies(fullQuotes, screenerData);
    allResults[symbol] = btResults;
    console.log(`[${i+1}/${symbols.length}] ${symbol}: Done (${fullQuotes.length} bars)`);
  } catch (e) {
    console.log(`[${i+1}/${symbols.length}] ${symbol}: ERROR - ${e.message}`);
  }
  
  // Save progress every 10 stocks
  if (i % 10 === 0) {
    fs.writeFileSync('backtest_progress.json', JSON.stringify(allResults, null, 2));
  }
}

fs.writeFileSync('backtest_summary.json', JSON.stringify(allResults, null, 2));
console.log(`Done in ${((Date.now() - startTime) / 1000).toFixed(1)}s. Processed ${Object.keys(allResults).length} stocks.`);
