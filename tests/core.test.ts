import { CASH_GREEN, cardColor, hexOf, isPicked, pickedColor, readHex, shades, toHex, toHsv, visibleOn } from '../src/core/colors';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { BRANDS, brandOf, contrast, freeName, findBrands, inkOn } from '../src/core/brands';
import { describe as group, expect, it } from 'vitest';
import * as M from '../src/core/money';
import { evaluate, pressKey } from '../src/core/calc';
import * as D from '../src/core/dates';
import { nextOccurrence, occurrence, occurrencesBetween, type Schedule } from '../src/core/recurrence';
import { budgetStatus, carryForward, periodFor } from '../src/core/budget';
import * as A from '../src/core/analytics';
import { type BalanceInput, balanceInsights, type InsightInput, insights, nextSaid, plain, readSaid, type Said, textOf, writeSaid } from '../src/core/insights';
import { parseEntries, parseLine, type ParseContext } from '../src/core/parser';

group('money', () => {
  it('parses text exactly, without floats', () => {
    expect(M.parseAmount('1,234.5', 2)).toBe(123450);
    expect(M.parseAmount('0.29', 2)).toBe(29);
    expect(M.parseAmount('4.35', 2)).toBe(435); // 4.35 * 100 is 434.99999999999994 as a float
    expect(M.parseAmount('.5', 2)).toBe(50);
    expect(M.parseAmount('500', 0)).toBe(500);
    expect(M.parseAmount('1.234', 3)).toBe(1234);
    expect(M.parseAmount('12.300', 2)).toBe(1230);
  });
  it('rejects what it cannot represent', () => {
    for (const [t, e] of [['12.345', 2], ['1.5', 0], ['', 2], ['.', 2], ['abc', 2], ['1e5', 2], ['99999999999999999', 2]] as const) expect(() => M.parseAmount(t, e), t).toThrow(M.MoneyError);
  });
  it('round-trips every exponent', () => {
    for (const e of [0, 2, 3]) for (const v of [0, 1, 9, 10, 99, 100, 101, 123456789, -5, -12345]) expect(M.parseAmount(M.toDecimal(v, e), e)).toBe(v);
  });
  it('formats by currency', () => {
    expect(M.formatMoney(123456789, 'PHP')).toBe('₱1,234,567.89');
    expect(M.formatMoney(-5, 'USD')).toBe('−$0.05');
    expect(M.formatMoney(1500, 'JPY')).toBe('¥1,500');
    expect(M.formatMoney(100000, 'PHP', { sign: true, trim: true })).toBe('+₱1,000');
    expect(M.formatMoney(1234, 'KWD')).toBe('KD 1.234');
  });
  it('sums without drift and refuses fractions', () => {
    expect(M.sum(Array(1000).fill(10))).toBe(10000);
    expect(() => M.sum([0.1])).toThrow();
  });
  it('rounds half away from zero, both signs', () => {
    expect(M.mulDiv(5, 1, 2)).toBe(3);
    expect(M.mulDiv(-5, 1, 2)).toBe(-3);
    expect(M.mulDiv(10, 1, 3)).toBe(3);
  });
  it('converts across different decimal places', () => {
    expect(M.convert(10000, 'USD', 'PHP', '56.25')).toBe(562500);
    expect(M.convert(1000, 'JPY', 'PHP', '0.3789')).toBe(37890);
    expect(M.convert(37890, 'PHP', 'JPY', '2.6392')).toBe(1000);
    expect(M.convert(1000, 'KWD', 'USD', '3.25')).toBe(325);
    expect(M.convert(-10000, 'USD', 'PHP', '56.25')).toBe(-562500);
    expect(M.convert(777, 'PHP', 'PHP', '1')).toBe(777);
  });
  it('validates rates', () => {
    expect(M.normalizeRate('056.2500')).toBe('56.25');
    for (const r of ['0', '0.000', '', 'x', '-1', '1.12345678901']) expect(() => M.normalizeRate(r), r).toThrow();
  });
  it('makes shares that add to 100', () => {
    expect(M.shares([1, 1, 1])).toEqual([34, 33, 33]);
    expect(M.shares([0, 0])).toEqual([0, 0]);
    for (let s = 1; s < 200; s++) expect(M.shares([s, s * 7 % 13, 17, s * s % 31]).reduce((a, b) => a + b)).toBe(100);
  });
  it('never rounds 99.9% up to 100%', () => { expect(M.percentOf(999, 1000)).toBe(99); expect(M.percentOf(1000, 1000)).toBe(100); });
});

group('calculator', () => {
  it('respects precedence and stays exact', () => {
    expect(evaluate('0.1+0.2', 2)).toBe(30);
    expect(evaluate('120+35×2', 2)).toBe(19000);
    expect(evaluate('100÷3×3', 2)).toBe(10000);
    expect(evaluate('100÷3', 2)).toBe(3333);
    expect(evaluate('500-200-100', 2)).toBe(20000);
    expect(evaluate('50+', 2)).toBe(5000);
    expect(evaluate('', 2)).toBe(0);
  });
  it('rejects division by zero', () => expect(() => evaluate('5÷0', 2)).toThrow('zero'));
  it('guards key presses', () => {
    const type = (keys: string, e = 2) => [...keys].reduce((t, k) => pressKey(t, k, e), '');
    expect(type('007')).toBe('7');
    expect(type('1.2.345')).toBe('1.23');
    expect(type('5++-3')).toBe('5-3');
    expect(type('+5')).toBe('5');
    expect(type('.5')).toBe('0.5');
    expect(type('1.5', 0)).toBe('15');
    expect(type('10+0.5')).toBe('10+0.5');
    expect(pressKey('12', 'back', 2)).toBe('1');
  });
});

group('dates', () => {
  it('clamps month ends from the anchor and recovers', () => {
    expect(['2026-01-31', '2026-02-28', '2026-03-31', '2026-04-30']).toEqual([0, 1, 2, 3].map((n) => D.addMonths('2026-01-31', n)));
    expect(D.addMonths('2028-02-29', 12)).toBe('2029-02-28');
    expect(D.addMonths('2026-01-15', -1)).toBe('2025-12-15');
    expect(D.addMonths('2026-03-31', -1)).toBe('2026-02-28');
  });
  it('validates and measures', () => {
    expect(D.isDay('2026-02-29')).toBe(false);
    expect(D.isDay('2028-02-29')).toBe(true);
    expect(D.diffDays('2026-02-28', '2026-03-01')).toBe(1);
    expect(D.weekStart('2026-06-14', 1)).toBe('2026-06-08');
    expect(D.weekStart('2026-06-14', 0)).toBe('2026-06-14');
  });
  it('keeps the recorded wall clock wherever it is read', () => {
    const s = D.stamp('2026-06-15', 23, 30);
    expect(s.localDate).toBe('2026-06-15');
    expect(D.clockAt(s.occurredAt, s.tzOffsetMin)).toBe('23:30');
    expect(D.clockAt('2026-06-15T15:30:00.000Z', 480)).toBe('23:30');
  });
  it('formats time', () => { expect(D.time12('00:05')).toBe('12:05 AM'); expect(D.time12('13:00')).toBe('1:00 PM'); });
});

group('recurrence', () => {
  const s = (o: Partial<Schedule>): Schedule => ({ frequency: 'monthly', interval: 1, anchor: '2026-01-31', endDate: null, ...o });
  it('does not drift after a short month', () => expect(occurrencesBetween(s({}), '2026-01-01', '2026-05-31')).toEqual(['2026-01-31', '2026-02-28', '2026-03-31', '2026-04-30', '2026-05-31']));
  it('honours interval, end date and window', () => {
    expect(occurrencesBetween(s({ frequency: 'weekly', interval: 2, anchor: '2026-06-01' }), '2026-06-02', '2026-07-01')).toEqual(['2026-06-15', '2026-06-29']);
    expect(occurrencesBetween(s({ endDate: '2026-02-28' }), '2026-01-01', '2026-12-31')).toHaveLength(2);
    expect(occurrencesBetween(s({}), '2025-01-01', '2025-12-31')).toEqual([]);
  });
  it('handles leap day yearly', () => expect([0, 1, 4].map((n) => occurrence(s({ frequency: 'yearly', anchor: '2028-02-29' }), n))).toEqual(['2028-02-29', '2029-02-28', '2032-02-29']));
  it('matches brute force far from the anchor', () => {
    for (const f of ['daily', 'weekly', 'monthly', 'yearly'] as const) for (const interval of [1, 3]) {
      const sc = s({ frequency: f, interval, anchor: '2019-10-31' });
      const all = Array.from({ length: 4000 }, (_, n) => occurrence(sc, n)).filter((d) => d >= '2026-02-01' && d <= '2027-03-05');
      expect(occurrencesBetween(sc, '2026-02-01', '2027-03-05')).toEqual(all);
    }
  });
  it('finds the next one', () => { expect(nextOccurrence(s({}), '2026-02-10')).toBe('2026-02-28'); expect(nextOccurrence(s({ endDate: '2026-02-01' }), '2026-02-10')).toBeNull(); });
});

group('budgets', () => {
  it('finds the period for any anchor day', () => {
    expect(periodFor('monthly', '2026-01-01', '2026-02-14')).toEqual({ start: '2026-02-01', end: '2026-02-28' });
    expect(periodFor('monthly', '2026-01-25', '2026-06-15')).toEqual({ start: '2026-05-25', end: '2026-06-24' });
    expect(periodFor('monthly', '2026-01-31', '2026-02-28')).toEqual({ start: '2026-02-28', end: '2026-03-30' });
    expect(periodFor('biweekly', '2026-06-05', '2026-06-04')).toEqual({ start: '2026-05-22', end: '2026-06-04' });
    expect(periodFor('yearly', '2026-04-01', '2027-03-31')).toEqual({ start: '2026-04-01', end: '2027-03-31' });
  });
  it('tiles time with no gaps or overlaps', () => {
    for (const p of ['weekly', 'biweekly', 'monthly', 'yearly'] as const) for (const anchor of ['2026-01-31', '2024-02-29', '2026-06-15']) {
      let r = periodFor(p, anchor, '2025-01-01');
      for (let i = 0; i < 40; i++) { const next = periodFor(p, anchor, D.addDays(r.end, 1)); expect(next.start).toBe(D.addDays(r.end, 1)); r = next; }
    }
  });
  const range = { start: '2026-06-01', end: '2026-06-30' };
  it('reports each state at its boundary', () => {
    expect(budgetStatus(10000, 0, 7999, range, '2026-06-15')).toMatchObject({ percent: 79, state: 'ok', remaining: 2001, daysLeft: 16, perDay: 125 });
    expect(budgetStatus(10000, 0, 8000, range, '2026-06-15').state).toBe('near');
    expect(budgetStatus(10000, 0, 10000, range, '2026-06-15').state).toBe('reached');
    expect(budgetStatus(10000, 0, 10001, range, '2026-06-15')).toMatchObject({ state: 'over', remaining: -1, perDay: 0, percent: 100 });
  });
  it('carries unspent money only', () => {
    expect(carryForward([{ limit: 100, spent: 60 }, { limit: 100, spent: 200 }, { limit: 100, spent: 90 }])).toBe(10);
    expect(budgetStatus(100, 40, 120, range, '2026-06-15')).toMatchObject({ allocated: 140, remaining: 20 });
  });
});

group('analytics', () => {
  const r = (date: string, type: 'income' | 'expense', total: number, categoryId: string | null = 'a'): A.DailyRow => ({ date, type, total, categoryId, count: 1 });
  const rows = [r('2026-05-10', 'expense', 500), r('2026-06-01', 'income', 10000, 's'), r('2026-06-01', 'expense', 300), r('2026-06-03', 'expense', 700, 'b'), r('2026-06-03', 'expense', 100, 'b1')];
  it('totals', () => expect(A.totals(A.inRange(rows, '2026-06-01', '2026-06-30'))).toEqual({ income: 10000, expense: 1100, net: 8900, count: 4 }));
  it('rolls subcategories into parents', () => expect(A.byCategory(A.inRange(rows, '2026-06-01', '2026-06-30'), 'expense', (id) => (id === 'b1' ? 'b' : null))).toEqual([{ id: 'b', total: 800, count: 2, share: 73 }, { id: 'a', total: 300, count: 1, share: 27 }]));
  it('fills quiet days with zero', () => expect(A.dailySeries(rows, '2026-06-01', '2026-06-03').map((d) => d.total)).toEqual([300, 0, 800]));
  it('groups months', () => expect(A.monthlySeries(rows, '2026-06-20', 3).map((m) => [m.month, m.expense])).toEqual([['2026-04-01', 0], ['2026-05-01', 500], ['2026-06-01', 1100]]));
  it('compares fairly', () => {
    expect(A.comparableRanges('2026-03-31')).toEqual({ current: ['2026-03-01', '2026-03-31'], previous: ['2026-02-01', '2026-02-28'] });
    expect(A.change(150, 100)).toBe(50);
    expect(A.change(100, 0)).toBeNull();
  });
  it('groups planned items by day and finds the next money in', () => {
    const at = (date: string, amount: number) => ({ date, amount, name: date, ruleId: date });
    const items = [at('2026-06-20', 50), at('2026-06-10', -30), at('2026-06-15', -5), at('2026-06-20', 70), at('2026-07-30', 900)];
    expect(A.byDay(items, '2026-06-15', '2026-06-30').map((g) => [g.day, g.items.length, g.net])).toEqual([['2026-06-15', 2, -35], ['2026-06-20', 2, 120]]);
    expect([A.relief(items, '2026-06-15', '2026-06-30')?.amount, A.relief(items, '2026-06-20', '2026-06-30')]).toEqual([70, undefined]);
  });
  it('picks round axis values', () => {
    expect(A.ticks(-422021, 155079)).toEqual([-400000, -200000, 0]);
    expect([A.ticks(0, 100, 100), A.ticks(-90, 0, 100), A.ticks(0, 7_000_000)]).toEqual([[0, 100], [0], [0, 5_000_000]]);
  });
  it('forecasts, counting overdue items today', () => {
    const f = A.forecast(1000, [{ date: '2026-06-10', amount: -300, name: '', ruleId: '' }, { date: '2026-06-17', amount: -900, name: '', ruleId: '' }, { date: '2026-06-18', amount: 5000, name: '', ruleId: '' }, { date: '2026-07-30', amount: -1, name: '', ruleId: '' }], '2026-06-15', 5);
    expect(f.points.map((p) => p.balance)).toEqual([700, 700, -200, 4800, 4800, 4800]);
    expect(f).toMatchObject({ lowest: { date: '2026-06-17', balance: -200 }, closing: 4800, inflow: 5000, outflow: 1200 });
  });
  it('counts streaks', () => { expect(A.streak(['2026-06-14', '2026-06-13'], '2026-06-15')).toBe(2); expect(A.streak(['2026-06-12'], '2026-06-15')).toBe(0); });
});

group('quick entry', () => {
  const ctx: ParseContext = {
    today: '2026-06-15', defaultAccountId: 'cash',
    accounts: [{ id: 'cash', name: 'Cash', currency: 'PHP', exponent: 2 }, { id: 'gc', name: 'GCash', currency: 'PHP', exponent: 2 }, { id: 'bpi', name: 'BPI Savings', currency: 'PHP', exponent: 2 }, { id: 'yen', name: 'Yen Jar', currency: 'JPY', exponent: 0 }],
    categories: [{ id: 'food', name: 'Food', kind: 'expense' }, { id: 'tr', name: 'Transport', kind: 'expense' }, { id: 'bills', name: 'Bills', kind: 'expense' }, { id: 'sal', name: 'Salary', kind: 'income' }],
  };
  const ok = (t: string, c = ctx) => { const r = parseLine(t, c); if (!r.ok) throw new Error(r.error); return r.draft; };
  it('reads everyday phrases', () => {
    expect(ok('coffee 120')).toEqual({ type: 'expense', amount: 12000, accountId: 'cash', toAccountId: null, categoryId: 'food', note: 'coffee', date: '2026-06-15' });
    expect(ok('Spent 142.50 on coffee from GCash')).toMatchObject({ amount: 14250, accountId: 'gc', categoryId: 'food', note: 'coffee' });
    expect(ok('Salary 30k')).toMatchObject({ type: 'income', amount: 3000000, categoryId: 'sal' });
    expect(ok('bus ₱70 yesterday')).toMatchObject({ amount: 7000, categoryId: 'tr', date: '2026-06-14', note: 'bus' });
    expect(ok('Paid 3,421 for my electric bill last Friday')).toMatchObject({ amount: 342100, categoryId: 'bills', date: '2026-06-12' });
    expect(ok('1.5k groceries')).toMatchObject({ amount: 150000, note: 'groceries' });
    expect(ok('ramen 900 yen jar')).toMatchObject({ amount: 900, accountId: 'yen' });
  });
  it('reads transfers in either order', () => {
    expect(ok('transfer 5k bpi savings to gcash')).toMatchObject({ type: 'transfer', amount: 500000, accountId: 'bpi', toAccountId: 'gc', categoryId: null });
    expect(ok('moved 200 to cash from gcash')).toMatchObject({ type: 'transfer', accountId: 'gc', toAccountId: 'cash' });
  });
  it('learns from past notes', () => expect(ok('mystery 50', { ...ctx, history: { mystery: 'tr' } }).categoryId).toBe('tr'));
  it('asks instead of guessing', () => {
    expect(parseLine('coffee', ctx)).toMatchObject({ ok: false });
    expect(parseLine('coffee 120 cake 80', ctx)).toMatchObject({ ok: false });
    expect(parseLine('transfer 500 to gcash', ctx)).toMatchObject({ ok: false });
    expect(parseLine('lunch 0', ctx)).toMatchObject({ ok: false });
    expect(parseLine('snack 10.5 yen jar', ctx)).toMatchObject({ ok: false });
  });
  it('splits lines', () => expect(parseEntries('bus 70\ncoffee 142.50 gcash\n\n', ctx)).toHaveLength(2));
});

group('insights', () => {
  const row = (date: string, categoryId: string, total: number, type: 'expense' | 'income' = 'expense') => ({ date, type, categoryId, total, count: 1 });
  const base: InsightInput = {
    today: '2026-12-10', code: 'PHP', hidden: false, streak: 4, hasEntries: true,
    rows: [row('2026-11-03', 'food', 100000), row('2026-11-08', 'fun', 50000), row('2026-12-02', 'pay', 1000000, 'income'), row('2026-12-04', 'food', 80000), row('2026-12-05', 'snack', 70000), row('2026-12-09', 'fun', 25000)],
    categories: [{ id: 'food', name: 'Food', parentId: null }, { id: 'snack', name: 'Snacks', parentId: 'food' }, { id: 'fun', name: 'Fun', parentId: null }, { id: 'pay', name: 'Salary', parentId: null }],
    budgets: [{ categoryId: 'food', name: 'Food', range: { end: '2026-12-31' }, status: budgetStatus(100000, 0, 150000, { start: '2026-12-01', end: '2026-12-31' }, '2026-12-10') }],
    planned: [{ name: 'Internet', income: false, date: '2026-12-11', amount: 169900 }, { name: 'Salary', income: true, date: '2026-12-15', amount: 1000000 }],
    accounts: [{ name: 'Card', type: 'credit', balance: -58000, creditLimit: 100000 }], goals: [{ name: 'Trip', target: 100000, saved: 62000 }],
  };
  const said = (d: InsightInput) => insights(d).flatMap((x) => x.texts);
  it('states facts that match the records', () => {
    const s = said(base);
    for (const line of ['Food is ₱500 over budget.', 'Food is your biggest spend this month at ₱1,500.', '85% of this month’s spending went to Food.', 'Food is up 50% from this point last month.', 'You’ve spent ₱250 less on Fun than by this day last month.',
      'You’ve kept 82% of this month’s income so far.', 'You spend about ₱175 a day this month.', 'Dec 4 was your biggest spending day this month at ₱800.', 'You logged no spending on 6 days this month.', 'Internet for ₱1,699 is due tomorrow.', 'Set aside ₱1,699 for what is due before Salary on Dec 15.',
      'Card is at 58% of its limit.', 'Trip is 62% funded.', '₱380 more and Trip is fully funded.', 'You’ve logged 4 days in a row. ', 'Spending is 17% higher than by this day last month.']) expect(s.some((x) => plain(x).startsWith(line)), line).toBe(true);
    expect(insights(base)[0].id).toBe('over:Food');
  });
  it('never shows an amount while amounts are hidden', () => {
    const s = said({ ...base, hidden: true });
    expect(s.length).toBeGreaterThan(8);
    expect(s.filter((x) => x.includes('₱'))).toEqual([]);
  });
  it('invents nothing without records', () => {
    const empty = { ...base, rows: [], budgets: [], planned: [], goals: [], streak: 0, accounts: [{ name: 'Cash', type: 'cash', balance: 0, creditLimit: null }] };
    expect(insights(empty).map((x) => x.id)).toEqual(['fine']);
    expect(insights({ ...empty, hasEntries: false }).map((x) => x.id)).toEqual(['first']);
    expect(insights({ ...empty, accounts: [] }).map((x) => x.id)).toEqual(['start']);
  });
  it('pairs each fact with one bold thought, and stays short', () => { for (const h of [true, false]) for (const x of said({ ...base, hidden: h })) { expect(x.split('**').length, x).toBe(3); expect(plain(x).length, x).toBeLessThanOrEqual(130); expect(x, x).not.toContain('!'); } });
  it('says something new on every visit, also after a restart', () => {
    const list = insights(base);
    let last: Said | null = null;
    const seen: string[] = [];
    for (let i = 0; i < list.length * 2; i++) { last = readSaid(writeSaid(nextSaid(list, last))); seen.push(textOf(list, last!).text); }
    seen.forEach((x, i) => i && expect(x).not.toBe(seen[i - 1]));
    expect(new Set(seen.slice(0, list.length)).size).toBe(list.length);
    expect(new Set(seen).size).toBe(new Set(list.flatMap((x) => x.texts)).size);
    expect(readSaid(undefined)).toBeNull();
    expect(readSaid('junk')).toBeNull();
    expect(nextSaid(list, { id: 'gone', n: 3 }).id).toBe(list[0].id);
  });
});

group('balance insights', () => {
  const acct = (name: string, type: string, balance: number, more = {}) => ({ name, type, balance, baseBalance: balance, creditLimit: null, minBalance: null, currency: 'PHP', ...more });
  const base: BalanceInput = {
    today: '2026-12-10', code: 'PHP', hidden: false, until: '2027-01-31', spent30: 300000,
    accounts: [acct('Bank', 'bank', 600000, { minBalance: 1000000 }), acct('Cash', 'cash', 200000), acct('Card', 'credit', -80000, { creditLimit: 100000 })],
    history: [{ date: '2026-12-08', value: null }, { date: '2026-12-09', value: 700000 }, { date: '2026-12-10', value: 720000 }],
    flow: [{ date: '2026-12-15', amount: -500000, name: 'Rent', ruleId: 'r' }, { date: '2026-12-20', amount: 900000, name: 'Pay', ruleId: 'p' }],
  };
  const said = (d: BalanceInput) => balanceInsights(d).flatMap((x) => x.texts);
  it('pairs figures that match the balances with kind words', () => expect(balanceInsights(base).map((x) => x.texts[0])).toEqual([
    '₱4,000 more gets Bank back to its minimum. **Very fixable**, and worth doing first.', 'Your planned bills are covered until Jan 31. Nothing flashy, just **bills that won’t surprise you**.',
    'You’re up ₱200 since Dec 9. Not overnight magic, just **steady progress** you can repeat.', 'Bank holds 75% of your money. **One strong base**, with the rest within reach.',
    'About 2 months of spending is covered. Not bulletproof yet, but **the base is there**.', 'You own more than you owe. Debt’s still there, but **you’re on the right side of it**.',
    'Card is at 80% of its limit. **A little extra now** saves you interest later.', 'Checking in takes a minute, but **it changes how you spend**. Good call opening this.']));
  it('stays honest when things go badly', () => {
    const low = balanceInsights({ ...base, flow: [{ ...base.flow[0], amount: -900000 }] });
    expect(plain(low.find((x) => x.id === 'low')!.texts[0])).toBe('Money may run out on Dec 15. Not great, but you’re seeing it early, and that helps.');
    expect(low.some((x) => x.id === 'kind')).toBe(false);
    const debt = said({ ...base, accounts: [acct('Cash', 'cash', 1000), acct('Loan', 'loan', -900000)], history: [{ date: '2026-12-09', value: 0 }, { date: '2026-12-10', value: -899000 }], spent30: 300000 });
    expect(debt.map(plain)).toContain('You owe more than you own right now. It’s a starting point, and each payment moves it.');
    expect(debt.join(' ')).not.toMatch(/right side|steady progress|safety net|won’t surprise/);
  });
  it('keeps every line short enough for the card on a phone, with one bold thought', () => { for (const h of [true, false]) for (const x of said({ ...base, hidden: h })) { expect(plain(x).length, x).toBeLessThanOrEqual(105); expect(x.split('**').length, x).toBe(3); } });
  it('keeps hidden amounts hidden and invents nothing', () => {
    expect(said({ ...base, hidden: true }).filter((x) => x.includes('₱'))).toEqual([]);
    expect(balanceInsights({ ...base, accounts: [acct('Cash', 'cash', 0)], history: base.history.slice(-1), flow: [], spent30: null }).map((x) => x.id)).toEqual(['new']);
  });
});

group('colors', () => {
  it('stores a picked color beside the theme\'s own', () => {
    expect(['#000000', '#FFFFFF', '#12AB0F'].map((c) => hexOf(pickedColor(c), []))).toEqual(['#000000', '#FFFFFF', '#12AB0F']);
    expect([hexOf(1, ['#111111', '#222222']), isPicked(7), isPicked(pickedColor('#000000'))]).toEqual(['#222222', false, true]);
  });
  it('turns hue, strength and brightness into a code and back', () => { for (const c of ['#FF0000', '#00FF00', '#0000FF', '#127C41', '#FFCB3D', '#808080', '#000000', '#FFFFFF', '#8A3FD1']) expect(toHex(toHsv(c))).toBe(c); });
  it('reads typed codes', () => expect(['#1a2b3c', 'ABC', ' 127c41 ', '#12', 'green'].map(readHex)).toEqual(['#1A2B3C', '#AABBCC', '#127C41', null, null]));
  it('makes cash green, without touching a color someone picked', () => {
    expect(cardColor({ type: 'cash', color: 3 })).toBe(CASH_GREEN); expect(cardColor({ type: 'bank', color: 3 })).toBe(3);
    expect(cardColor({ type: 'cash', color: pickedColor('#FFCB3D') })).toBe(pickedColor('#FFCB3D')); expect(contrast(hexOf(CASH_GREEN, []), '#FFFFFF')).toBeGreaterThanOrEqual(4.5);
  });
  it('shades a card without losing its text', () => { for (const c of [...BRANDS.map((b) => b.color), hexOf(CASH_GREEN, []), '#FFFFFF', '#000000', '#FF0000', '#80FF00']) { const x = shades(c); expect(x.from, c).not.toBe(x.to); for (const end of [x.from, x.to]) expect(contrast(end, x.ink), c + end).toBeGreaterThanOrEqual(Math.min(4.5, contrast(c, x.ink))); } });
  it('keeps small icons visible on either theme', () => { for (const s of ['#FFFFFF', '#1E1E1E']) for (const c of ['#000000', '#FFFFFF', '#FFFF00', '#000080']) expect(contrast(visibleOn(c, s), s), c + s).toBeGreaterThanOrEqual(1.99); });
});

group('banks and e-wallets', () => {
  const of = (name: string, type: 'ewallet' | 'bank' | 'cash' = 'ewallet', brand: string | null = null) => brandOf({ name, type, brand })?.id;
  it('knows an account by its name', () => {
    expect(['GCash', 'My GCash savings', 'PayMaya', 'Maya', 'Maybank', 'BDO', 'BDO Pay', 'bpi payroll', 'China Bank Savings', 'Chinabank', 'SeaBank', 'Coins.ph', 'UnionDigital', 'Union Bank', 'EastWest Rural Bank'].map((n) => of(n)))
      .toEqual(['gcash', 'gcash', 'maya', 'maya', 'maybank', 'bdo', 'bdopay', 'bpi', 'chinabanksavings', 'chinabank', 'maribank', 'coins', 'uniondigital', 'unionbank', 'eastwestrural']);
  });
  it('does not guess from ordinary words, cash, or part of a word', () => {
    expect(['Everyday Bank', 'Mobile Wallet', 'Rainy Day', 'Credit Card', "Maya's school fund", 'Salmon fishing trip', 'Wise choices', 'Abdominal'].map((n) => of(n))).toEqual(Array(8).fill(undefined));
    expect(of('GCash', 'cash')).toBeUndefined();
  });
  it('numbers a second wallet with the same company', () => { expect(freeName('GCash', ['Cash'])).toBe('GCash'); expect(freeName('GCash', ['gcash', 'GCash 2'])).toBe('GCash 3'); expect(of(freeName('GCash', ['GCash']))).toBe('gcash'); });
  it('puts the person\'s choice before the name', () => { expect(of('GCash', 'ewallet', '')).toBeUndefined(); expect(of('Allowance', 'ewallet', 'gcash')).toBe('gcash'); });
  it('finds a brand by its own name, with a unique id, readable text and a logo file that exists', () => {
    expect(new Set(BRANDS.map((b) => b.id)).size).toBe(BRANDS.length);
    for (const b of BRANDS) { expect(of(b.name, 'bank'), b.name).toBe(b.id); expect(contrast(b.color, inkOn(b.color)), b.name).toBeGreaterThanOrEqual(4.5); expect(findBrands(b.name)).toContain(b); }
    const used = [...readFileSync('src/ui/logos.ts', 'utf8').matchAll(/^ {2}(\w+): require\('\.\.\/\.\.\/(.+?)'\)/gm)];
    for (const [, id, file] of used) { expect(BRANDS.some((b) => b.id === id), id).toBe(true); expect(existsSync(file), file).toBe(true); }
    expect(used.length).toBe(readdirSync('assets/brands').length);
  });
});
