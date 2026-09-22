import { describe, expect, it } from 'vitest';
import { eligibleModelBaskets, enrichModelTransactions } from '../services/modelPortfolioReporting.js';

const row = (id: number, txn_type: string, quantity: number, price: number, extra = {}) => ({ id, txn_id: `T${id}`, symbol: 'ABC', date: `2026-09-${String(id).padStart(2, '0')}`, txn_type, quantity, price, ...extra });
describe('model portfolio reporting', () => {
  it('keeps averaging and partial exits in one cycle, but separates re-entry', () => {
    const result = enrichModelTransactions([
      row(1, 'BUY', 10, 100, { bucket: 'Elite Basket' }), row(2, 'AVERAGE', 10, 80),
      row(3, 'PARTIAL_BOOK', 5, 110), row(4, 'FULL_BOOK', 15, 120),
      row(5, 'BUY', 3, 150), row(6, 'FULL_BOOK', 3, 160),
    ].reverse(), { 'Quality Basket': ['ABC'] });
    expect(result[2].entry_date).toBe('2026-09-01');
    expect(result[3].entries).toHaveLength(2);
    expect(result[3].holding_days).toBe(3);
    expect(result[3].recorded_basket).toBe('Elite Basket');
    expect(result[3].current_baskets).toEqual(['Quality Basket']);
    expect(result[5].entry_price).toBe(150);
    expect(result[5].entries).toHaveLength(1);
    expect(result[5].recorded_basket).toBeNull();
  });
  it('does not manufacture an entry for incomplete historical records', () => {
    const [exit] = enrichModelTransactions([row(1, 'STOP', 10, 50)], {});
    expect(exit.entry_date).toBeNull();
    expect(exit.entry_price).toBeNull();
    expect(exit.holding_days).toBeNull();
  });
  it('uses numeric transaction order when a stock exits and re-enters on one day', () => {
    const result = enrichModelTransactions([row(3, 'BUY', 10, 120), row(2, 'FULL_BOOK', 10, 110), row(1, 'BUY', 10, 100)].map(r => ({ ...r, date: '2026-09-01' })), {});
    expect(result[1].entry_price).toBe(100);
    expect(result[2].entry_price).toBe(120);
  });
  it('requires membership in an authorized basket', () => {
    const baskets = { Elite: ['ABC'], Growth: ['XYZ', 'ABC'] };
    expect(eligibleModelBaskets('XYZ', { baskets: ['Elite'] }, baskets)).toEqual([]);
    expect(eligibleModelBaskets('ABC.NS', { baskets: ['Elite', 'Growth'] }, baskets)).toEqual(['Elite', 'Growth']);
  });
});
