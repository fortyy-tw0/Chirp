import { byCategory, change, comparableRanges, type DailyRow, dailySeries, type FlowItem, forecast, inRange, LIQUID, totals } from './analytics';
import type { BudgetStatus } from './budget';
import { addDays, type Day, diffDays, monthStart, shortDate } from './dates';
import { formatMoney, mulDiv, percentOf, sum } from './money';

export type Mood = 'hello' | 'wave' | 'think' | 'look' | 'smile' | 'content' | 'cheer' | 'run' | 'tired';
/** One thing the mascot can say. `texts` are different wordings of the same fact. */
export type Insight = { id: string; texts: string[]; go: string; pose: Mood };
export type InsightInput = {
  today: Day; code: string; /** Leaves every amount out. */ hidden: boolean; streak: number; hasEntries: boolean;
  /** From the first day of last month. */
  rows: DailyRow[];
  categories: { id: string; name: string; parentId: string | null }[];
  budgets: { categoryId: string | null; name: string; range: { end: Day }; status: BudgetStatus }[];
  /** The next open date of each planned item. `amount` is in the main currency, positive. */
  planned: { name: string; income: boolean; date: Day; amount: number }[];
  accounts: { name: string; type: string; balance: number; creditLimit: number | null }[];
  goals: { name: string; target: number; saved: number }[];
};

/** Everything worth saying today, starting with the most urgent. Each line comes from the person's own records, and is left out when there is too little to go on. */
export function insights(d: InsightInput): Insight[] {
  const { today, hidden } = d;
  if (!d.accounts.length) return [{ id: 'start', texts: ['Start by adding the account you use most.'], go: '/account-edit', pose: 'hello' }];
  if (!d.hasEntries) return [{ id: 'first', texts: ['Log your first expense with the Add button.', 'Log your first expense and I can start spotting patterns.'], go: '/entry', pose: 'wave' }];

  const out: Insight[] = [];
  const say = (id: string, go: string, pose: Mood, ...texts: string[]) => out.push({ id, go, pose, texts });
  const m = (v: number) => formatMoney(v, d.code, { trim: true });
  const days = (n: number) => `${n} ${n === 1 ? 'day' : 'days'}`;
  const start = monthStart(today);
  const now = inRange(d.rows, start, today);
  const before = inRange(d.rows, ...comparableRanges(today).previous);
  const month = totals(now);
  const past = totals(before);
  const elapsed = diffDays(start, today) + 1;

  const budget = (b: InsightInput['budgets'][number]) => {
    const s = b.status;
    if (s.state === 'over') say(`over:${b.name}`, '/budgets', 'tired', `${b.name} is ${hidden ? '' : m(-s.remaining) + ' '}over budget.`, `You have passed your ${b.name} budget${hidden ? '' : ` by ${m(-s.remaining)}`}.`);
    else say(`near:${b.name}`, '/budgets', 'think', `${b.name} has used ${s.percent}% of its budget.`, `${b.name} is at ${s.percent}% of its budget${s.daysLeft > 1 ? `, with ${days(s.daysLeft)} to go` : ' on its last day'}.`);
  };
  // The worst one leads. The others come at the end, so the mascot does not talk about budgets several visits in a row.
  const tight = d.budgets.filter((b) => b.status.state !== 'ok').sort((a, b) => Number(b.status.state === 'over') - Number(a.status.state === 'over') || b.status.percent - a.status.percent);
  tight.slice(0, 1).forEach(budget);
  const late = d.planned.filter((p) => p.date <= today);
  if (late.length) say('late', '/planned', 'think', `${late.length === 1 ? `${late[0].name} is` : `${late.length} planned items are`} waiting for you.`);

  const main = d.budgets.find((b) => !b.categoryId);
  if (main && !hidden && main.status.perDay > 0) say('daily', '/budgets', 'smile', `You can spend ${m(main.status.perDay)} a day until ${shortDate(main.range.end)}.`, `${m(main.status.remaining)} is left in your budget until ${shortDate(main.range.end)}.`);

  const diff = change(month.expense, past.expense);
  if (diff !== null && diff <= -5) say('month', '/reports', 'cheer', `You have spent ${-diff}% less than by this day last month.`, `Nice work! Spending is down ${-diff}% from this point last month.`);
  else if (diff !== null && diff >= 5) say('month', '/reports', 'think', `Spending is ${diff}% higher than by this day last month.`, `You have spent ${diff}% more than at this point last month.`);

  const name = (id: string | null) => d.categories.find((c) => c.id === id)?.name;
  const parent = (id: string) => d.categories.find((c) => c.id === id)?.parentId ?? null;
  const slices = byCategory(now, 'expense', parent);
  const top = slices.find((s) => name(s.id));
  if (top) say('top', '/reports', 'look', `${name(top.id)} is your biggest spend this month${hidden ? '' : ` at ${m(top.total)}`}.`, `${percentOf(top.total, month.expense)}% of this month’s spending went to ${name(top.id)}.`);

  // The category that moved most in money, so a tiny one that doubled does not win.
  const old = new Map(byCategory(before, 'expense', parent).map((s) => [s.id, s.total]));
  const moves = slices.filter((s) => name(s.id) && old.get(s.id)).map((s) => ({ name: name(s.id), by: s.total - old.get(s.id)!, pct: change(s.total, old.get(s.id)!)! }));
  const up = moves.filter((x) => x.pct >= 10).sort((a, b) => b.by - a.by)[0];
  const down = moves.filter((x) => x.pct <= -10).sort((a, b) => a.by - b.by)[0];
  if (up) say('up', '/reports', 'think', `${up.name} is up ${up.pct}% from this point last month.`, ...(hidden ? [] : [`You have spent ${m(up.by)} more on ${up.name} than by this day last month.`]));
  if (down) say('down', '/reports', 'cheer', `${down.name} is down ${-down.pct}% from this point last month.`, ...(hidden ? [] : [`You have spent ${m(-down.by)} less on ${down.name} than by this day last month.`]));

  const week = totals(inRange(d.rows, addDays(today, -6), today)).expense;
  const last = totals(inRange(d.rows, addDays(today, -13), addDays(today, -7))).expense;
  const turn = change(week, last);
  if (turn !== null && Math.abs(turn) >= 5) say('week', '/reports', turn < 0 ? 'cheer' : 'think', `You spent ${Math.abs(turn)}% ${turn < 0 ? 'less' : 'more'} in the last 7 days than in the 7 before.`);

  if (month.income > 0 && month.net > 0) say('kept', '/reports', 'cheer', `You have kept ${percentOf(month.net, month.income)}% of this month’s income so far.`, ...(hidden ? [] : [`You have kept ${m(month.net)} of this month’s income so far.`]));
  else if (month.income > 0 && month.net < 0) say('kept', '/reports', 'tired', `You have spent ${hidden ? '' : m(-month.net) + ' '}more than you earned this month.`);

  const series = dailySeries(d.rows, start, today);
  if (elapsed >= 5 && month.expense > 0) {
    if (!hidden) say('average', '/reports', 'look', `You spend about ${m(mulDiv(month.expense, 1, elapsed))} a day this month.`);
    const big = series.reduce((a, b) => (b.total > a.total ? b : a));
    say('peak', '/reports', 'look', `${shortDate(big.date)} was your biggest spending day this month${hidden ? '' : ` at ${m(big.total)}`}.`);
    // Someone who began halfway through the month did not have quiet days before that.
    const first = d.rows.reduce((a, r) => (r.date < a ? r.date : a), today);
    const quiet = series.filter((x) => x.date >= first && x.date < today && x.total === 0).length;
    if (quiet) say('quiet', '/reports', 'cheer', `You logged no spending on ${days(quiet)} this month.`);
  }

  const bills = d.planned.filter((p) => !p.income && p.date > today).sort((a, b) => a.date.localeCompare(b.date));
  const pay = d.planned.filter((p) => p.income && p.date > today).sort((a, b) => a.date.localeCompare(b.date))[0];
  if (bills[0]) say('bill', '/planned', 'smile', `${bills[0].name}${hidden ? '' : ` for ${m(bills[0].amount)}`} is due ${diffDays(today, bills[0].date) === 1 ? 'tomorrow' : `in ${days(diffDays(today, bills[0].date))}`}.`);
  if (pay) {
    const due = bills.filter((b) => b.date <= pay.date);
    say('pay', '/planned', 'run', `${pay.name} arrives in ${days(diffDays(today, pay.date))}.`, ...(due.length && !hidden ? [`Set aside ${m(sum(due.map((b) => b.amount)))} for what is due before ${pay.name} on ${shortDate(pay.date)}.`] : []));
  }

  const card = d.accounts.filter((a) => a.type === 'credit' && a.creditLimit && a.balance < 0).map((a) => ({ name: a.name, used: percentOf(-a.balance, a.creditLimit!) })).sort((a, b) => b.used - a.used)[0];
  if (card && card.used >= 30) say('card', '/accounts', 'think', `${card.name} is at ${card.used}% of its limit.`);
  const goal = d.goals.filter((g) => g.target > 0 && g.saved > 0 && g.saved < g.target).sort((a, b) => b.saved / b.target - a.saved / a.target)[0];
  if (goal) say('goal', '/goals', 'run', `${goal.name} is ${percentOf(goal.saved, goal.target)}% funded.`, ...(hidden ? [] : [`${m(goal.target - goal.saved)} more and ${goal.name} is fully funded.`]));
  if (d.streak >= 3) say('streak', '/activity', 'cheer', `You have logged ${d.streak} days in a row. Keep it up!`);

  tight.slice(1).forEach(budget);

  if (!out.length) say('fine', '/budgets', 'content', 'Everything is on track.', 'Nothing needs your attention today.');
  return out;
}

export type BalanceInput = {
  today: Day; code: string; hidden: boolean;
  accounts: { name: string; type: string; balance: number; baseBalance: number; creditLimit: number | null; minBalance: number | null; currency: string }[];
  /** Net worth at the end of each recent day, oldest first. Null before the first entry. */
  history: { date: Day; value: number | null }[];
  flow: FlowItem[]; /** The last day of `flow`. */ until: Day;
  /** Spending in the last 30 days, or null when the records do not go back that far. */
  spent30: number | null;
};
/** What stands out about the balances, for the Accounts page. Each line pairs a figure with a few kind words, and never praises what is not going well. Short, because the card is small on a phone. */
export function balanceInsights(d: BalanceInput): Insight[] {
  const out: Insight[] = [];
  const say = (id: string, go: string, pose: Mood, ...texts: string[]) => out.push({ id, go, pose, texts });
  const m = (v: number, code = d.code) => formatMoney(v, code, { trim: true });
  const own = sum(d.accounts.filter((a) => a.baseBalance > 0).map((a) => a.baseBalance));
  const owe = -sum(d.accounts.filter((a) => a.baseBalance < 0).map((a) => a.baseBalance));

  for (const a of d.accounts) if (a.minBalance && a.balance < a.minBalance) say(`min:${a.name}`, '/accounts', 'think', d.hidden ? `${a.name} is below its minimum. A small top-up fixes it.` : `${m(a.minBalance - a.balance, a.currency)} more gets ${a.name} back to its minimum. You can do it!`);

  const liquid = sum(d.accounts.filter((a) => LIQUID.includes(a.type)).map((a) => a.baseBalance));
  let short = false;
  if (d.flow.length) {
    const low = forecast(liquid, d.flow, d.today, diffDays(d.today, d.until)).lowest;
    short = low.balance < 0;
    if (short && low.date <= d.today) say('low', '/forecast', 'tired', 'Money is tight today. Start with the bill that matters most, then take it step by step.');
    else if (short) say('low', '/forecast', 'tired', `Money may run out on ${shortDate(low.date)}. You still have time to plan for it.`, `${shortDate(low.date)} looks tight. A few small cuts now can help.`);
    else if (low.date > d.today) say('low', '/forecast', 'smile', `Your planned bills are covered until ${shortDate(d.until)}. Well planned!`, ...(d.hidden ? [] : [`Even at your lowest, you should still have ${m(low.balance)}. Nice cushion!`]));
  }

  const known = d.history.filter((h) => h.value !== null) as { date: Day; value: number }[];
  if (known.length > 1) {
    const first = known[0], move = known[known.length - 1].value - first.value;
    const pct = change(known[known.length - 1].value, first.value);
    const by = d.hidden ? `${Math.abs(pct ?? 0)}%` : m(Math.abs(move)), since = shortDate(first.date);
    if (move && (!d.hidden || pct)) {
      if (move > 0) say('move', '/reports', 'cheer', `You are up ${by} since ${since}. Keep it going!`, `${by} more than on ${since}. Your effort is paying off!`);
      else say('move', '/reports', 'think', `Down ${by} since ${since}. One week does not define you.`, `Down ${by} since ${since}. Every small saving helps you bounce back.`);
    } else if (!move) say('move', '/reports', 'content', `Holding steady since ${since}. Steady is good!`);
  }

  const held = d.accounts.filter((a) => a.baseBalance > 0).sort((a, b) => b.baseBalance - a.baseBalance);
  if (held.length > 1) say('most', '/accounts', 'look', `${held[0].name} holds ${percentOf(held[0].baseBalance, own)}% of your money. Good to know where it lives!`, `Your money is spread over ${held.length} accounts, all in one view. Nice and tidy!`);
  if (d.spent30 && liquid > 0) {
    const days = Math.floor((liquid * 30) / d.spent30);
    const time = days < 60 ? `${days} ${days === 1 ? 'day' : 'days'}` : days < 730 ? `${Math.floor(days / 30)} months` : `${Math.floor(days / 365)} years`;
    if (days >= 90) say('last', '/forecast', 'cheer', `You could cover about ${time} of spending. That is a strong safety net!`, `About ${time} of spending saved up. Future you says thanks!`);
    else if (days >= 30) say('last', '/forecast', 'smile', `You have about ${time} of spending covered. Keep building it!`, `About ${time} covered. Three months is a great next goal.`);
    else say('last', '/forecast', 'think', `About ${time} of spending left. Small savings add up, so start with one.`);
  }
  if (owe > 0 && own > 0) {
    if (owe > own) say('owe', '/accounts', 'think', 'You owe more than you own right now. Each payment brings you closer.', ...(d.hidden ? [] : [`${m(owe)} to pay off. One payment at a time, you will get there.`]));
    else say('owe', '/accounts', 'smile', `You own more than you owe. You are on solid ground!`, `What you owe is ${percentOf(owe, own)}% of what you own. Keep chipping away at it!`);
  }
  for (const a of d.accounts) if (a.type === 'credit' && a.creditLimit && a.balance < 0 && percentOf(-a.balance, a.creditLimit) >= 30) say(`card:${a.name}`, '/accounts', 'think', `${a.name} is at ${percentOf(-a.balance, a.creditLimit)}% of its limit. Paying a little extra now helps.`);
  // Kind words that need no figure, for a day when nothing is wrong.
  if (out.length && !short && own >= owe) say('kind', '/activity', 'cheer', 'Checking in on your money is a win by itself.', 'Small steps every day lead to big savings.', 'You are building a good habit. Be proud of it!', 'Knowing where your money goes puts you in charge.');
  if (!out.length) say('new', '/entry', 'wave', 'Great start! Log a few entries and I will cheer you on.');
  return out;
}

/** What was said last, saved as `id|count`, so the next visit says something else even after a restart. */
export type Said = { id: string; n: number };
export const readSaid = (s?: string): Said | null => { const at = s?.lastIndexOf('|') ?? -1; const n = Number(s?.slice(at + 1)); return at > 0 && Number.isInteger(n) ? { id: s!.slice(0, at), n } : null; };
export const writeSaid = (s: Said) => `${s.id}|${s.n}`;
/** Goes through the list in order, then starts again with the other wordings. */
export function nextSaid(list: Insight[], last: Said | null): Said {
  return { id: list[(list.findIndex((x) => x.id === last?.id) + 1) % list.length].id, n: (last?.n ?? -1) + 1 };
}
export function textOf(list: Insight[], said: Said): Insight & { text: string } {
  const x = list.find((i) => i.id === said.id) ?? list[0];
  return { ...x, text: x.texts[Math.floor(said.n / list.length) % x.texts.length] };
}
