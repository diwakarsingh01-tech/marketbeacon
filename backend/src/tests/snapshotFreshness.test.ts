import { describe, expect, it } from 'vitest';
import { isSnapshotFresh } from '../utils/snapshotFreshness.js';
import { formatIstDate, parseIstDate, isTradingDayIst, hasMarketCalendar } from '../utils/marketCalendarIst.js';
import { canonicalSymbol } from '../utils/symbols.js';

describe('daily snapshot freshness and IST calendar', () => {
  const friday = { quote: { regularMarketTime: Date.parse('2026-09-11T10:00:00Z') / 1000 } };
  it.each(['2026-09-12T12:00:00Z', '2026-09-13T12:00:00Z', '2026-09-14T12:00:00Z', '2026-09-15T03:00:00Z'])('keeps Friday close fresh through weekend/holiday/pre-open %s', now => {
    expect(isSnapshotFresh(friday, new Date(now))).toBe(true);
  });
  it('requires Tuesday data after Tuesday close', () => {
    expect(isSnapshotFresh(friday, new Date('2026-09-15T10:01:00Z'))).toBe(false);
  });
  it('does not manufacture freshness from a recent refresh timestamp', () => {
    expect(isSnapshotFresh({ lastUpdated: '2026-09-14T12:00:00Z' }, new Date('2026-09-14T12:00:00Z'))).toBe(false);
  });
  it('rejects invalid, future and unsupported-calendar data', () => {
    expect(isSnapshotFresh({ quote: { regularMarketTime: 'bad' } })).toBe(false);
    expect(isSnapshotFresh(friday, new Date('2026-09-10T12:00:00Z'))).toBe(false);
    expect(hasMarketCalendar(new Date('2027-01-04T12:00:00Z'))).toBe(false);
    expect(isSnapshotFresh(friday, new Date('2027-01-04T12:00:00Z'))).toBe(false);
  });
  it('uses the IST date boundary independent of host timezone', () => {
    expect(formatIstDate(new Date('2026-01-16T18:29:59Z'))).toBe('2026-01-16');
    expect(formatIstDate(new Date('2026-01-16T18:30:00Z'))).toBe('2026-01-17');
    expect(parseIstDate('2026-01-17').toISOString()).toBe('2026-01-16T18:30:00.000Z');
    expect(isTradingDayIst(new Date('2026-01-16T18:30:00Z'))).toBe(false);
  });
  it.each(['2026-03-26', '2026-03-31', '2026-05-28', '2026-06-26', '2026-09-14', '2026-10-20', '2026-11-10'])('recognizes official 2026 holiday %s', day => {
    expect(isTradingDayIst(parseIstDate(day))).toBe(false);
  });
  it('maps legacy Tata Motors to passenger vehicles, preserving commercial vehicles', () => {
    expect(canonicalSymbol(' tatamotors.ns ')).toBe('TMPV');
    expect(canonicalSymbol('TMPV')).toBe('TMPV');
    expect(canonicalSymbol('TMCV.NS')).toBe('TMCV');
  });
});
