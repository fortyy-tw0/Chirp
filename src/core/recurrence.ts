import { addDays, addMonths, type Day, diffDays } from './dates';

export type Frequency = 'daily' | 'weekly' | 'monthly' | 'yearly';
export type Schedule = { frequency: Frequency; interval: number; anchor: Day; endDate: Day | null };

/** The nth date, always derived from the anchor. Jan 31 monthly gives Feb 28, then Mar 31. */
export function occurrence(s: Schedule, n: number): Day {
  switch (s.frequency) {
    case 'daily': return addDays(s.anchor, n * s.interval);
    case 'weekly': return addDays(s.anchor, n * s.interval * 7);
    case 'monthly': return addMonths(s.anchor, n * s.interval);
    case 'yearly': return addMonths(s.anchor, n * s.interval * 12);
  }
}

/** Every scheduled date in [from, to], inclusive. */
export function occurrencesBetween(s: Schedule, from: Day, to: Day): Day[] {
  if (!Number.isInteger(s.interval) || s.interval < 1) throw new Error('Interval must be at least 1');
  const span = { daily: 1, weekly: 7, monthly: 31, yearly: 366 }[s.frequency] * s.interval;
  // Starts at or before the first match: `span` is never shorter than the real step.
  let n = Math.max(0, Math.floor(diffDays(s.anchor, from) / span));
  const out: Day[] = [];
  for (; ; n++) {
    const d = occurrence(s, n);
    if (d > to || (s.endDate && d > s.endDate)) return out;
    if (d >= from) out.push(d);
  }
}

export function nextOccurrence(s: Schedule, from: Day): Day | null {
  const horizon = addMonths(from > s.anchor ? from : s.anchor, 12 * s.interval + 12);
  return occurrencesBetween(s, from, horizon)[0] ?? null;
}

export function describe(s: Pick<Schedule, 'frequency' | 'interval'>): string {
  const unit = { daily: 'day', weekly: 'week', monthly: 'month', yearly: 'year' }[s.frequency];
  return s.interval === 1 ? `Every ${unit}` : `Every ${s.interval} ${unit}s`;
}
