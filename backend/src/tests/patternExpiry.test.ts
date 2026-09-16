import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
const db = vi.hoisted(() => ({ all: vi.fn(), run: vi.fn().mockResolvedValue({ changes: 1 }) }));
vi.mock('../db.js', () => ({ getDB: () => db }));
import { expireOldPatterns } from '../services/patternSignals.js';
import { isPatternExpired } from '../utils/marketCalendar.js';

describe('persisted pattern expiry', () => {
  beforeEach(() => { vi.clearAllMocks(); vi.useFakeTimers(); vi.setSystemTime(new Date('2026-09-15T03:30:00Z')); });
  afterEach(() => vi.useRealTimers());
  it('keeps patterns at the five-session boundary and expires older ones', () => {
    expect(isPatternExpired('2026-09-07')).toBe(false);
    expect(isPatternExpired('2026-09-04')).toBe(true);
  });
  it('expires only old active rows, guarding against a concurrent status or trigger change', async () => {
    db.all.mockResolvedValue([
      { id: 1, triggerDate: '2026-09-04', symbol: 'TCS', strategy: 'BOLLINGER' },
      { id: 2, triggerDate: '2026-09-11', symbol: 'INFY', strategy: 'BOLLINGER' },
    ]);
    expect(await expireOldPatterns()).toBe(1);
    expect(db.run).toHaveBeenCalledTimes(1);
    expect(db.run).toHaveBeenCalledWith(expect.stringContaining("AND status = 'ACTIVE' AND triggerDate = ?"), [1, '2026-09-04']);
  });
});
