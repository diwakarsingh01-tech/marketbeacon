/** NSE/CML/70875, effective 2025-10-24. TMCV is a separate security. */
export function canonicalSymbol(symbol: string): string {
  const clean = symbol.trim().toUpperCase().replace(/\.NS$/, '');
  return clean === 'TATAMOTORS' ? 'TMPV' : clean;
}
