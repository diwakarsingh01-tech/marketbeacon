/** Dates are real instants; shift once and use UTC accessors for IST fields. */
export const IST_TIMEZONE = 'Asia/Kolkata';
export const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
export function getIstNow(): Date { return new Date(); }
export function formatIstDate(date: Date): string {
  return new Date(date.getTime() + IST_OFFSET_MS).toISOString().slice(0, 10);
}
export function parseIstDate(value: string): Date {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return new Date(NaN);
  const date = new Date(value + 'T00:00:00+05:30');
  return Number.isFinite(date.getTime()) && formatIstDate(date) === value ? date : new Date(NaN);
}
export function formatIstDisplay(date: Date): string {
  return date.toLocaleString('en-GB', { timeZone: IST_TIMEZONE, day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }) + ' IST';
}
export function formatIstTime(date: Date): string {
  return date.toLocaleTimeString('en-GB', { timeZone: IST_TIMEZONE, hour: '2-digit', minute: '2-digit', hour12: false });
}
// 2026 source: https://nsearchives.nseindia.com/content/circulars/CMTR71775.pdf
// Historical 2024/2025 dates retained. Future calendars must be supplied from NSE circulars.
// Regular sessions only; Muhurat session times require a separate exchange schedule.
const MARKET_HOLIDAYS: Record<string, string[]> = {
  "2024": [
    "2024-01-26",
    "2024-03-08",
    "2024-03-25",
    "2024-03-29",
    "2024-04-11",
    "2024-04-17",
    "2024-05-01",
    "2024-06-17",
    "2024-07-17",
    "2024-08-15",
    "2024-10-02",
    "2024-11-01",
    "2024-11-15",
    "2024-12-25"
  ],
  "2025": [
    "2025-01-26",
    "2025-02-26",
    "2025-03-14",
    "2025-03-31",
    "2025-04-10",
    "2025-04-14",
    "2025-04-18",
    "2025-05-01",
    "2025-06-07",
    "2025-07-06",
    "2025-08-15",
    "2025-10-02",
    "2025-10-21",
    "2025-11-05",
    "2025-12-25"
  ],
  "2026": [
    "2026-01-26",
    "2026-02-15",
    "2026-03-03",
    "2026-03-21",
    "2026-03-26",
    "2026-03-31",
    "2026-04-03",
    "2026-04-14",
    "2026-05-01",
    "2026-05-28",
    "2026-06-26",
    "2026-08-15",
    "2026-09-14",
    "2026-10-02",
    "2026-10-20",
    "2026-11-08",
    "2026-11-10",
    "2026-11-24",
    "2026-12-25"
  ]
};
export function hasMarketCalendar(date: Date): boolean {
  return Number.isFinite(date.getTime()) && Object.hasOwn(MARKET_HOLIDAYS, formatIstDate(date).slice(0, 4));
}
export function isMarketHolidayIst(date: Date): boolean {
  const day = formatIstDate(date);
  return (MARKET_HOLIDAYS[day.slice(0, 4)] || []).includes(day);
}
export function isWeekendIst(date: Date): boolean {
  const day = new Date(date.getTime() + IST_OFFSET_MS).getUTCDay();
  return day === 0 || day === 6;
}
export function isTradingDayIst(date: Date): boolean {
  return !isWeekendIst(date) && !isMarketHolidayIst(date);
}
function tradingDays(from: Date, count: number, direction: number): Date[] {
  if (!Number.isInteger(count) || count < 0 || !Number.isFinite(from.getTime())) throw new Error('Invalid trading day range');
  const result: Date[] = [];
  let current = parseIstDate(formatIstDate(from));
  while (result.length < count) {
    if (isTradingDayIst(current)) result.push(current);
    current = new Date(current.getTime() + direction * DAY_MS);
  }
  return result;
}
export function getNextTradingDaysIst(from: Date, count: number): Date[] { return tradingDays(from, count, 1); }
export function getPreviousTradingDaysIst(from: Date, count: number): Date[] { return tradingDays(from, count, -1); }
/** Inclusive of both endpoints, retained for compatibility. */
export function countTradingDaysIst(start: Date, end: Date): number {
  let current = parseIstDate(formatIstDate(start));
  const last = parseIstDate(formatIstDate(end));
  let count = 0;
  while (current <= last) {
    if (isTradingDayIst(current)) count++;
    current = new Date(current.getTime() + DAY_MS);
  }
  return count;
}
export function getNextTradingDayIst(from: Date): Date { return getNextTradingDaysIst(new Date(from.getTime() + DAY_MS), 1)[0]; }
export function getLatestTradingDayIst(): Date { return getPreviousTradingDaysIst(getIstNow(), 1)[0]; }
export function isTradingDayStr(day: string): boolean { return isTradingDayIst(parseIstDate(day)); }
export function getFinancialYearIst(date: Date): string {
  const [year, month] = formatIstDate(date).split('-').map(Number);
  return `FY${month >= 4 ? year + 1 : year}`;
}
export function getQuarterIst(date: Date): number { return Math.ceil(Number(formatIstDate(date).slice(5, 7)) / 3); }
export function getFirstTradingDayOfMonthIst(year: number, month: number): Date {
  return getNextTradingDaysIst(parseIstDate(`${year}-${String(month).padStart(2, '0')}-01`), 1)[0];
}
export function getFirstTradingDayOfQuarterIst(year: number, quarter: number): Date { return getFirstTradingDayOfMonthIst(year, (quarter - 1) * 3 + 1); }
export function getNextValidIndianTradingDay(): Date { return getNextTradingDayIst(getIstNow()); }
export { formatIstDate as formatDate, parseIstDate as parseDate };
