/**
 * A calendar day is a 'YYYY-MM-DD' string. Arithmetic runs on UTC midnights only, so
 * daylight saving changes and the phone's time zone can never move a day.
 */
export type Day = string;

const pad = (n: number, w = 2) => String(n).padStart(w, '0');
const toUTC = (d: Day) => { const [y, m, dd] = d.split('-').map(Number); return Date.UTC(y, m - 1, dd); };
const fromUTC = (ms: number): Day => { const d = new Date(ms); return `${pad(d.getUTCFullYear(), 4)}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`; };

export function isDay(text: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(text) && !Number.isNaN(toUTC(text)) && fromUTC(toUTC(text)) === text;
}
/** The wall-clock day of an instant in the device time zone. */
export function localDay(at: Date = new Date()): Day {
  return `${pad(at.getFullYear(), 4)}-${pad(at.getMonth() + 1)}-${pad(at.getDate())}`;
}
export const addDays = (d: Day, n: number): Day => fromUTC(toUTC(d) + n * 86_400_000);
export const diffDays = (from: Day, to: Day): number => Math.round((toUTC(to) - toUTC(from)) / 86_400_000);
/** 0 = Sunday */
export const weekday = (d: Day): number => new Date(toUTC(d)).getUTCDay();
export const daysInMonth = (y: number, m: number): number => new Date(Date.UTC(y, m, 0)).getUTCDate();

/** Adds months to an anchor, clamping to month end. Always call it from the original anchor so the 31st comes back. */
export function addMonths(anchor: Day, n: number): Day {
  const [y, m, d] = anchor.split('-').map(Number);
  const index = y * 12 + (m - 1) + n;
  const ny = Math.floor(index / 12);
  const nm = (index % 12) + 1;
  return `${pad(ny, 4)}-${pad(nm)}-${pad(Math.min(d, daysInMonth(ny, nm)))}`;
}
export const monthStart = (d: Day): Day => d.slice(0, 8) + '01';
export const monthEnd = (d: Day): Day => { const [y, m] = d.split('-').map(Number); return d.slice(0, 8) + pad(daysInMonth(y, m)); };
export const weekStart = (d: Day, firstDay = 1): Day => addDays(d, -((weekday(d) - firstDay + 7) % 7));

/** Instant for a chosen day and time in the device zone, plus what is needed to show it again anywhere. */
export function stamp(day: Day, hours: number, minutes: number): { occurredAt: string; localDate: Day; tzOffsetMin: number } {
  const [y, m, d] = day.split('-').map(Number);
  const at = new Date(y, m - 1, d, hours, minutes);
  return { occurredAt: at.toISOString(), localDate: day, tzOffsetMin: -at.getTimezoneOffset() };
}
/** Wall-clock HH:MM where the entry was recorded. */
export function clockAt(occurredAt: string, tzOffsetMin: number): string {
  return new Date(Date.parse(occurredAt) + tzOffsetMin * 60_000).toISOString().slice(11, 16);
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const monthName = (d: Day, short = false) => { const n = MONTHS[Number(d.slice(5, 7)) - 1]; return short ? n.slice(0, 3) : n; };
export const shortDate = (d: Day) => `${monthName(d, true)} ${Number(d.slice(8))}`;
export const longDate = (d: Day) => `${WEEKDAYS[weekday(d)]}, ${monthName(d)} ${Number(d.slice(8))}`;
export const monthYear = (d: Day) => `${monthName(d)} ${d.slice(0, 4)}`;
export function relativeDay(d: Day, today: Day): string {
  const n = diffDays(today, d);
  if (n === 0) return 'Today';
  if (n === -1) return 'Yesterday';
  if (n === 1) return 'Tomorrow';
  return d.slice(0, 4) === today.slice(0, 4) ? longDate(d) : `${shortDate(d)}, ${d.slice(0, 4)}`;
}
export function time12(hhmm: string): string {
  const [h, m] = hhmm.split(':').map(Number);
  return `${h % 12 || 12}:${pad(m)} ${h < 12 ? 'AM' : 'PM'}`;
}
