/** Position-append logic for user portfolios (stocks_json array). Pure — unit tested. */

export interface PortfolioPosition {
  symbol: string;
  name?: string;
  qty: number;
  buy_price: number;
  entryPrice?: number;
  buy_date?: string;
  stop_loss?: number | null;
  target?: number | null;
  strategy?: string;
  tranche?: string;
  notes?: string;
  added_at: string;
}

export function parsePositions(stocksJson: unknown): PortfolioPosition[] {
  if (!stocksJson) return [];
  try {
    const parsed = typeof stocksJson === 'string' ? JSON.parse(stocksJson) : stocksJson;
    if (Array.isArray(parsed)) return parsed as PortfolioPosition[];
    if (parsed && Array.isArray((parsed as any).positions)) return (parsed as any).positions;
    return [];
  } catch {
    return [];
  }
}

export function appendPosition(
  stocksJson: unknown,
  pos: Omit<PortfolioPosition, 'added_at'> & { added_at?: string }
): { stocksJson: string; count: number } {
  const symbol = (pos.symbol || '').trim().toUpperCase();
  if (!symbol) throw new Error('symbol required');
  const qty = Number(pos.qty);
  const buyPrice = Number(pos.buy_price ?? pos.entryPrice);
  if (!Number.isFinite(qty) || qty <= 0) throw new Error('qty must be a positive number');
  if (!Number.isFinite(buyPrice) || buyPrice <= 0) throw new Error('buy_price must be a positive number');
  const full: PortfolioPosition = {
    ...pos,
    symbol,
    qty,
    buy_price: buyPrice,
    entryPrice: buyPrice,
    buy_date: pos.buy_date || new Date().toISOString().split('T')[0],
    added_at: pos.added_at || new Date().toISOString(),
  };
  const list = parsePositions(stocksJson);
  list.push(full);
  return { stocksJson: JSON.stringify(list), count: list.length };
}
