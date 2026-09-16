import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

import {
  isMarketHoliday, isWeekend, isTradingDay,
  getPreviousTradingDays, getNextTradingDays, countTradingDays,
  formatDate, parseDate, getLatestTradingDay, isPatternExpired
} from '../utils/marketCalendar.js';
import { formatIstDate, getIstNow, IST_OFFSET_MS } from '../utils/marketCalendarIst.js';

describe('Indian Market Calendar', () => {
  afterEach(() => vi.useRealTimers());
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-01-16T04:30:00Z'));
  });

  describe('formatDate / parseDate (IST-aware)', () => {
    it('formatDate returns YYYY-MM-DD', () => {
      const date = new Date('2026-01-15T10:00:00Z');
      const result = formatDate(date);
      expect(result).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    });

    it('parseDate converts string to Date', () => {
      const date = parseDate('2026-01-15');
      expect(date instanceof Date).toBe(true);
      expect(formatDate(date)).toBe('2026-01-15');
    });

    it('formatIstDate returns IST date string', () => {
      const date = new Date('2026-01-15T10:00:00Z');
      const result = formatIstDate(date);
      expect(typeof result).toBe('string');
      expect(result.length).toBeGreaterThan(0);
    });

    it('IST offset is +5:30', () => {
      expect(IST_OFFSET_MS).toBe(5.5 * 60 * 60 * 1000);
    });
  });

  describe('isWeekend', () => {
    it('Friday is a trading weekday in India', () => {
      const friday = new Date('2026-01-16T00:00:00Z');
      expect(isWeekend(friday)).toBe(false);
    });

    it('Saturday is a weekend', () => {
      const saturday = new Date('2026-01-17T00:00:00Z');
      expect(isWeekend(saturday)).toBe(true);
    });

    it('Monday is not a weekend', () => {
      const monday = new Date('2026-01-19T00:00:00Z');
      expect(isWeekend(monday)).toBe(false);
    });

    it('Thursday is not a weekend', () => {
      const thursday = new Date('2026-01-15T00:00:00Z');
      expect(isWeekend(thursday)).toBe(false);
    });
  });

  describe('isMarketHoliday', () => {
    it('Republic Day (Jan 26) is a holiday', () => {
      expect(isMarketHoliday(new Date('2026-01-26T00:00:00Z'))).toBe(true);
    });

    it('Normal weekday is NOT a holiday', () => {
      expect(isMarketHoliday(new Date('2026-02-02T00:00:00Z'))).toBe(false);
    });
  });

  describe('isTradingDay', () => {
    it('Returns true for Monday', () => {
      expect(isTradingDay(new Date('2026-01-05T00:00:00Z'))).toBe(true);
    });

    it('Returns true for Friday', () => {
      expect(isTradingDay(new Date('2026-01-16T00:00:00Z'))).toBe(true);
    });

    it('Returns false for Saturday (weekend)', () => {
      expect(isTradingDay(new Date('2026-01-17T00:00:00Z'))).toBe(false);
    });
  });

  describe('getNextTradingDays', () => {
    it('Includes Friday when the range begins on Friday', () => {
      const friday = new Date('2026-01-16T00:00:00Z');
      const next = getNextTradingDays(friday, 1);
      expect(formatDate(next[0])).toBe('2026-01-16');
    });

    it('Skips holidays', () => {
      const dayAfterRepublicDay = new Date('2026-01-26T00:00:00Z');
      const next = getNextTradingDays(dayAfterRepublicDay, 1);
      expect(formatDate(next[0])).toBe('2026-01-27');
    });
  });

  describe('getPreviousTradingDays', () => {
    it('Returns correct count', () => {
      const date = new Date('2026-01-20T00:00:00Z');
      const days = getPreviousTradingDays(date, 5);
      expect(days.length).toBe(5);
    });
  });

  describe('countTradingDays', () => {
    it('Returns positive count for a month', () => {
      const start = new Date('2026-01-01T00:00:00Z');
      const end = new Date('2026-01-31T00:00:00Z');
      expect(countTradingDays(start, end)).toBeGreaterThan(0);
    });

    it('Same day returns 0 or 1', () => {
      const day = new Date('2026-01-05T00:00:00Z');
      const count = countTradingDays(day, day);
      expect(count).toBeGreaterThanOrEqual(0);
    });
  });

  describe('getLatestTradingDay', () => {
    it('Returns a Date object', () => {
      const result = getLatestTradingDay();
      expect(result instanceof Date).toBe(true);
    });
  });

  describe('isPatternExpired', () => {
    it('Returns false for recent pattern (1 day old)', () => {
      // Trigger was Jan 15, mocked "now" is Jan 16 morning = 1 trading day passed
      expect(isPatternExpired('2026-01-15', 5)).toBe(false);
    });

    it('Returns true for very old pattern', () => {
      // With mocked now=Jan 16, Jan 1 2025 is >5 trading days old
      expect(isPatternExpired('2025-01-01', 5)).toBe(true);
    });
  });
});