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
export type FlowItem = { date: Day; amount: number; name: string; ruleId: string };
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

/** Consecutive days with an entry, ending today or yesterday (today still counts as open). */
export function streak(days: Day[], today: Day): number {
  const set = new Set(days);
  let d = set.has(today) ? today : addDays(today, -1);
  let n = 0;
  while (set.has(d)) { n++; d = addDays(d, -1); }
  return n;
}
