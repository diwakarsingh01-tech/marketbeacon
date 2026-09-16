import { formatIstDate, parseIstDate, isTradingDayIst, hasMarketCalendar, IST_OFFSET_MS } from './marketCalendarIst.js';

/** Daily data must cover the latest completed regular NSE session. */
export function isSnapshotFresh(snapshot: any, now = new Date()): boolean {
  if (!hasMarketCalendar(now)) return false;
  let expected = parseIstDate(formatIstDate(now));
  const ist = new Date(now.getTime() + IST_OFFSET_MS);
  if (ist.getUTCHours() * 60 + ist.getUTCMinutes() < 15 * 60 + 30) {
    expected = new Date(expected.getTime() - 86400000);
  }
  while (!isTradingDayIst(expected)) expected = new Date(expected.getTime() - 86400000);
  if (!hasMarketCalendar(expected)) return false;
  // Fetch timestamps alone cannot establish the age of the underlying quotes.
  const raw = snapshot?.quote?.regularMarketTime ?? snapshot?.quotes?.at(-1)?.date;
  if (raw == null) return false;
  const quoteTime = new Date(typeof raw === 'number' ? (raw < 1e12 ? raw * 1000 : raw) : raw);
  if (!Number.isFinite(quoteTime.getTime()) || quoteTime > now) return false;
  return formatIstDate(quoteTime) >= formatIstDate(expected);
}
