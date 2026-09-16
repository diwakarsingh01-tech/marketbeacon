/** Compatibility API backed by one IST calendar. */
import { getIstNow, formatIstDate, parseIstDate, isTradingDayIst, getPreviousTradingDaysIst } from './marketCalendarIst.js';
export { getIstNow, formatIstDate, parseIstDate, IST_OFFSET_MS,
  formatIstDate as formatDate, parseIstDate as parseDate,
  isMarketHolidayIst as isMarketHoliday, isWeekendIst as isWeekend,
  isTradingDayIst as isTradingDay,
  getPreviousTradingDaysIst as getPreviousTradingDays,
  getNextTradingDaysIst as getNextTradingDays,
} from './marketCalendarIst.js';
/** Inclusive of start, exclusive of end, as used by pattern expiry. */
export function countTradingDays(start: Date, end: Date): number {
  let current = parseIstDate(formatIstDate(start));
  const last = parseIstDate(formatIstDate(end));
  let count = 0;
  while (current < last) {
    if (isTradingDayIst(current)) count++;
    current = new Date(current.getTime() + 86400000);
  }
  return count;
}
export function isPatternExpired(trigger: string, maxTradingDays = 5): boolean {
  const date = parseIstDate(trigger);
  if (!Number.isFinite(date.getTime())) return true;
  return countTradingDays(date, getIstNow()) > maxTradingDays;
}
export function getLatestTradingDay(): Date { return getPreviousTradingDaysIst(getIstNow(), 1)[0]; }
