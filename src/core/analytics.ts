import { addDays, addMonths, type Day, diffDays, monthEnd, monthStart } from './dates';
import { mulDiv, shares, sum } from './money';

/** One row per day, type and category, already summed in the base currency by the database. */
export type DailyRow = { date: Day; type: 'income' | 'expense'; categoryId: string | null; total: number; count: number };
export type Totals = { income: number; expense: number; net: number; count: number };

export function totals(rows: DailyRow[]): Totals {
  const income = sum(rows.filter((r) => r.type === 'income').map((r) => r.total));
  const expense = sum(rows.filter((r) => r.type === 'expense').map((r) => r.total));
  return { income, expense, net: income - expense, count: rows.reduce((n, r) => n + r.count, 0) };
}
export const inRange = (rows: DailyRow[], from: Day, to: Day) => rows.filter((r) => r.date >= from && r.date <= to);

export type Slice = { id: string | null; total: number; count: number; share: number };
/** Rolls subcategories up into their parent, largest first. */
export function byCategory(rows: DailyRow[], type: 'income' | 'expense', parentOf: (id: string) => string | null = () => null): Slice[] {
  const map = new Map<string | null, { total: number; count: number }>();
  for (const r of rows) {
    if (r.type !== type) continue;
    const key = r.categoryId ? parentOf(r.categoryId) ?? r.categoryId : null;
    const cur = map.get(key) ?? { total: 0, count: 0 };
    map.set(key, { total: cur.total + r.total, count: cur.count + r.count });
  }
  const list = [...map].map(([id, v]) => ({ id, ...v })).sort((a, b) => b.total - a.total || String(a.id).localeCompare(String(b.id)));
  const pct = shares(list.map((l) => l.total));
  return list.map((l, i) => ({ ...l, share: pct[i] }));
}

/** Spending for every day in the range, with zeros for quiet days. */
export function dailySeries(rows: DailyRow[], from: Day, to: Day, type: 'income' | 'expense' = 'expense'): { date: Day; total: number }[] {
  const map = new Map<Day, number>();
  for (const r of rows) if (r.type === type) map.set(r.date, (map.get(r.date) ?? 0) + r.total);
  return Array.from({ length: diffDays(from, to) + 1 }, (_, i) => { const date = addDays(from, i); return { date, total: map.get(date) ?? 0 }; });
}

export function monthlySeries(rows: DailyRow[], lastMonth: Day, months: number): ({ month: Day } & Totals)[] {
  return Array.from({ length: months }, (_, i) => {
    const month = addMonths(monthStart(lastMonth), i - months + 1);
    return { month, ...totals(inRange(rows, month, monthEnd(month))) };
  });
}

/** Percent change, or null when there is nothing to compare against. */
export function change(current: number, previous: number): number | null {
  return previous === 0 ? null : mulDiv(current - previous, 100, Math.abs(previous));
}

/** Compares a partly finished month with the same number of days in the previous one. */
export function comparableRanges(today: Day): { current: [Day, Day]; previous: [Day, Day] } {
  const start = monthStart(today);
  const prev = addMonths(start, -1);
  const end = addDays(prev, diffDays(start, today));
  return { current: [start, today], previous: [prev, end > monthEnd(prev) ? monthEnd(prev) : end] };
}

/** Account types that can pay a bill today. The forecast starts from these. */
export const LIQUID = ['cash', 'ewallet', 'bank', 'savings'];
export type FlowItem = { date: Day; amount: number; name: string; ruleId: string; accountId?: string; /** Recorded already, so the balance has it. */ logged?: boolean };
export type FlowPoint = { date: Day; balance: number };
/** Running balance from today, applying each scheduled item on its date. Overdue items land on today. */
export function forecast(opening: number, items: FlowItem[], today: Day, days: number): { points: FlowPoint[]; lowest: FlowPoint; closing: number; inflow: number; outflow: number } {
  const last = addDays(today, days);
  const used = items.filter((i) => i.date <= last);
  let balance = opening;
  const points = Array.from({ length: days + 1 }, (_, n) => {
    const date = addDays(today, n);
    for (const i of used) if (n === 0 ? i.date <= date : i.date === date) balance += i.amount;
    return { date, balance };
  });
  return {
    points,
    lowest: points.reduce((a, b) => (b.balance < a.balance ? b : a)),
    closing: balance,
    inflow: sum(used.filter((i) => i.amount > 0).map((i) => i.amount)),
    outflow: -sum(used.filter((i) => i.amount < 0).map((i) => i.amount)),
  };
}

/** The next money to arrive after the lowest day. */
export const relief = (items: FlowItem[], lowest: Day, last: Day): FlowItem | undefined => items.filter((i) => i.amount > 0 && i.date > lowest && i.date <= last).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : b.amount - a.amount))[0];
/** Items by day, oldest first. Overdue items belong to today. */
export function byDay(items: FlowItem[], today: Day, last: Day): { day: Day; items: FlowItem[]; net: number }[] {
  const days = new Map<Day, FlowItem[]>();
  for (const i of items) if (i.date <= last) { const d = i.date < today ? today : i.date; days.set(d, [...(days.get(d) ?? []), i]); }
  return [...days].sort(([a], [b]) => (a < b ? -1 : 1)).map(([day, list]) => ({ day, items: list, net: sum(list.map((i) => i.amount)) }));
}
/** Round values for an axis, about three or four of them, always with zero when it is in range. */
export function ticks(lo: number, hi: number, least = 1): number[] {
  const rough = Math.max(least, (hi - lo) / 3), size = 10 ** Math.floor(Math.log10(rough));
  const step = size * ([1, 2, 5, 10].find((n) => size * n >= rough) ?? 10);
  const out: number[] = [];
  for (let v = Math.ceil(lo / step); v * step <= hi; v++) out.push(v * step || 0);
  return out;
}

/** Consecutive days with an entry, ending today or yesterday (today still counts as open). */
export function streak(days: Day[], today: Day): number {
  const set = new Set(days);
  let d = set.has(today) ? today : addDays(today, -1);
  let n = 0;
  while (set.has(d)) { n++; d = addDays(d, -1); }
  return n;
}
