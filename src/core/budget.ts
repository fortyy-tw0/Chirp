import { addDays, addMonths, type Day, diffDays } from './dates';
import { assertMinor, percentOf } from './money';

export type Period = 'weekly' | 'biweekly' | 'monthly' | 'yearly';
export type Range = { start: Day; end: Day };

/** The period containing `day`, counted from the budget's anchor. Both ends are inclusive. */
export function periodFor(period: Period, anchor: Day, day: Day): Range {
  if (period === 'weekly' || period === 'biweekly') {
    const len = period === 'weekly' ? 7 : 14;
    const n = Math.floor(diffDays(anchor, day) / len);
    const start = addDays(anchor, n * len);
    return { start, end: addDays(start, len - 1) };
  }
  const step = period === 'monthly' ? 1 : 12;
  const months = (Number(day.slice(0, 4)) - Number(anchor.slice(0, 4))) * 12 + Number(day.slice(5, 7)) - Number(anchor.slice(5, 7));
  let n = Math.floor(months / step);
  while (addMonths(anchor, n * step) > day) n--;
  while (addMonths(anchor, (n + 1) * step) <= day) n++;
  return { start: addMonths(anchor, n * step), end: addDays(addMonths(anchor, (n + 1) * step), -1) };
}

export type BudgetState = 'ok' | 'near' | 'reached' | 'over';
export type BudgetStatus = {
  limit: number; carried: number; allocated: number; spent: number; remaining: number;
  percent: number; state: BudgetState; daysLeft: number; perDay: number;
};

/**
 * allocated = limit + carried;  remaining = allocated − spent;  percent = ⌊spent ÷ allocated × 100⌋
 * perDay = ⌊remaining ÷ days left including today⌋, never below zero.
 */
export function budgetStatus(limit: number, carried: number, spent: number, range: Range, today: Day, alertAt = 80): BudgetStatus {
  const allocated = assertMinor(limit + carried);
  const remaining = assertMinor(allocated - spent);
  const percent = allocated > 0 ? percentOf(Math.max(0, spent), allocated) : spent > 0 ? 100 : 0;
  const state: BudgetState = remaining < 0 ? 'over' : remaining === 0 && spent > 0 ? 'reached' : percent >= alertAt ? 'near' : 'ok';
  const daysLeft = today > range.end ? 0 : diffDays(today < range.start ? range.start : today, range.end) + 1;
  const perDay = daysLeft > 0 && remaining > 0 ? Math.floor(remaining / daysLeft) : 0;
  return { limit, carried, allocated, spent, remaining, percent, state, daysLeft, perDay };
}

/** Rollover brings forward unspent money only. Overspending is reported in its own period and never carried. */
export function carryForward(periods: { limit: number; spent: number }[]): number {
  return periods.reduce((carry, p) => Math.max(0, assertMinor(p.limit + carry - p.spent)), 0);
}
