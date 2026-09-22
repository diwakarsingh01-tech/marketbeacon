export const EXIT_TYPES = ['FULL_BOOK', 'PARTIAL_BOOK', 'STOP'];

export function eligibleModelBaskets(symbol: string, strategy: { baskets: string[] }, baskets: Record<string, string[]>): string[] {
  return strategy.baskets.filter(name => (baskets[name] || []).includes(symbol.replace(/\.NS$/, '')));
}

// Match position cycles chronologically, including averaging and partial exits.
// Never infer an entry from the next purchase of the same stock.
export function enrichModelTransactions(rows: any[], baskets: Record<string, string[]>): any[] {
  const positions = new Map<string, { quantity: number; entries: any[] }>();
  return [...rows].sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id).map(row => {
    let position = positions.get(row.symbol);
    if (row.txn_type === 'BUY' || row.txn_type === 'AVERAGE') {
      if (!position) position = { quantity: 0, entries: [] };
      position.quantity += row.quantity;
      position.entries.push({ date: row.date, price: row.price, quantity: row.quantity, target_price: row.target_price, txn_type: row.txn_type, txn_id: row.txn_id, bucket: row.bucket });
      positions.set(row.symbol, position);
    }
    const entries = position?.entries.map(entry => ({ ...entry })) || [];
    const entryDate = entries[0]?.date || null;
    const historicalBasket = row.bucket || entries.find(entry => entry.bucket)?.bucket || null;
    const enriched = {
      ...row,
      entry_date: entryDate,
      entry_price: entries[0]?.price ?? null,
      entries,
      recorded_basket: historicalBasket,
      current_baskets: Object.entries(baskets).filter(([, symbols]) => symbols.includes(row.symbol.replace(/\.NS$/, ''))).map(([name]) => name),
      holding_days: entryDate && EXIT_TYPES.includes(row.txn_type) ? Math.round((Date.parse(row.date) - Date.parse(entryDate)) / 86400000) : null,
    };
    if (position && EXIT_TYPES.includes(row.txn_type)) {
      position.quantity -= row.quantity;
      if (position.quantity <= 0 || row.txn_type === 'FULL_BOOK') positions.delete(row.symbol);
    }
    return enriched;
  });
}
