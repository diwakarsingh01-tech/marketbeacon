import { describe, expect, it } from 'vitest';
import { appendPosition, parsePositions } from '../utils/portfolioPositions.js';

describe('portfolioPositions', () => {
  it('appends a valid position to an empty portfolio', () => {
    const { stocksJson, count } = appendPosition(null, {
      symbol: 'tcs', qty: 10, buy_price: 2200, buy_date: '2026-09-15',
    });
    expect(count).toBe(1);
    const list = parsePositions(stocksJson);
    expect(list[0].symbol).toBe('TCS');
    expect(list[0].entryPrice).toBe(2200);
    expect(list[0].buy_date).toBe('2026-09-15');
  });

  it('preserves existing positions and tolerates legacy shapes', () => {
    const existing = JSON.stringify([{ symbol: 'INFY', qty: 5, buy_price: 1000 }]);
    const { count } = appendPosition(existing, { symbol: 'RELIANCE', qty: 2, buy_price: 1257 });
    expect(count).toBe(2);
    expect(parsePositions('not-json')).toEqual([]);
    expect(parsePositions(null)).toEqual([]);
  });

  it('rejects missing symbol and non-positive qty/price with 400-class errors', () => {
    expect(() => appendPosition('[]', { symbol: '', qty: 1, buy_price: 10 })).toThrow('symbol required');
    expect(() => appendPosition('[]', { symbol: 'TCS', qty: 0, buy_price: 10 })).toThrow('qty must be a positive number');
    expect(() => appendPosition('[]', { symbol: 'TCS', qty: 1, buy_price: -5 })).toThrow('buy_price must be a positive number');
  });
});
