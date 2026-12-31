import { CASH_GREEN } from '../core/colors';
import { addDays, addMonths, type Day, monthStart, weekday } from '../core/dates';
import type { Repo } from './repo';
import type { TxInput } from './types';

/** What the sample accounts were called before they were real banks. */
const OLD: Record<string, string> = { 'Everyday Bank': 'BPI', 'Mobile Wallet': 'GCash', 'Rainy Day': 'MariBank', 'Credit Card': 'Metrobank' };
/** Brings a sample made by an older version up to date. Entries stay, and so does any account the person changed or whose new name is taken. */
export async function renameOldSample(repo: Repo): Promise<void> {
  const all = await repo.accounts();
  const taken = new Set([...all, ...(await repo.accounts({ archived: true }))].map((a) => a.name.toLowerCase()));
  for (const a of all) {
    const name = OLD[a.name];
    if (name && a.brand === null && !taken.has(name.toLowerCase())) await repo.saveAccount({ ...a, name }, a.id);
  }
}

/** Three months of believable activity, always relative to today. Deterministic, so tests can rely on it. */
export async function addSampleData(repo: Repo, today: Day): Promise<void> {
  const unit = repo.base === 'JPY' || repo.base === 'KRW' ? 1 : repo.base === 'KWD' ? 1000 : 100;
  const m = (n: number) => Math.round(n * unit);
  const cats = Object.fromEntries((await repo.categories()).map((c) => [c.name, c.id]));
  const base = repo.base;
  const cash = await repo.saveAccount({ name: 'Cash', type: 'cash', currency: base, opening: m(3500), color: CASH_GREEN });
  const bank = await repo.saveAccount({ name: 'BPI', type: 'bank', currency: base, opening: m(42000), color: 0 });
  const wallet = await repo.saveAccount({ name: 'GCash', type: 'ewallet', currency: base, opening: m(2800), color: 2 });
  const save = await repo.saveAccount({ name: 'MariBank', type: 'savings', currency: base, opening: m(60000), color: 6 });
  const card = await repo.saveAccount({ name: 'Metrobank', type: 'credit', currency: base, opening: m(-4200), creditLimit: m(50000), dueDay: 18, color: 1 });

  const start = addMonths(monthStart(today), -3);
  const out: TxInput[] = [];
  const add = (date: Day, type: 'expense' | 'income', amount: number, note: string, cat: string, accountId: string, time = '12:15') => {
    if (date <= today) out.push({ type, amount: m(amount), accountId, categoryId: cats[cat], note, date, time });
  };
  const move = (date: Day, amount: number, accountId: string, toAccountId: string, note: string) => {
    if (date <= today) out.push({ type: 'transfer', amount: m(amount), accountId, toAccountId, note, date, time: '09:30' });
  };
  let n = 0;
  for (let d = start; d <= today; d = addDays(d, 1), n++) {
    const wd = weekday(d);
    const workday = wd > 0 && wd < 6;
    if (workday) {
      add(d, 'expense', 46 + (n % 3) * 12, 'Train fare', 'Transport', wallet, '07:40');
      add(d, 'expense', 135 + ((n * 37) % 90), ['Lunch', 'Noodles', 'Rice bowl', 'Salad'][n % 4], 'Food', n % 3 ? wallet : cash);
      if (n % 3 === 0) add(d, 'expense', 120 + (n % 5) * 10, 'Coffee', 'Food', wallet, '15:05');
    }
    if (wd === 6) add(d, 'expense', 1450 + ((n * 71) % 700), 'Weekly groceries', 'Groceries', card, '10:20');
    if (wd === 0 && n % 2 === 0) add(d, 'expense', 380 + ((n * 13) % 240), 'Dinner with friends', 'Food', card, '19:30');
    if (n % 17 === 9) add(d, 'expense', 640 + ((n * 29) % 900), 'New shirt', 'Shopping', card, '16:45');
    if (n % 13 === 5) add(d, 'expense', 320, 'Movie night', 'Fun', wallet, '20:10');
    if (n % 29 === 11) add(d, 'expense', 850, 'Pharmacy', 'Health', card, '17:20');
  }
  for (let i = 0; i <= 3; i++) {
    const mo = addMonths(start, i);
    add(mo, 'income', 16000, 'Salary', 'Salary', bank, '08:00');
    add(addDays(mo, 14), 'income', 16000, 'Salary', 'Salary', bank, '08:00');
    add(addDays(mo, 3), 'expense', 9000, 'Rent', 'Home', bank, '09:00');
    add(addDays(mo, 7), 'expense', 2160 + i * 95, 'Electricity', 'Bills', bank, '09:00');
    if (i % 2) add(addDays(mo, 20), 'income', 4500, 'Logo project', 'Freelance', wallet, '14:00');
    move(addDays(mo, 1), 3000, bank, save, 'Monthly savings');
    move(addDays(mo, 2), 4000, bank, wallet, 'Top up');
    move(addDays(mo, 16), 2500, bank, wallet, 'Top up');
    move(addDays(mo, 17), 5200, bank, card, 'Card payment');
    move(addDays(mo, 5), 1500, bank, cash, 'Cash withdrawal');
  }
  out.sort((a, b) => (a.date + a.time < b.date + b.time ? -1 : 1));
  await repo.saveMany(out);

  const anchor = monthStart(today);
  for (const [cat, limit] of [['Food', 6500], ['Groceries', 8000], ['Transport', 1800], ['Shopping', 1500], ['Fun', 1200]] as const) {
    await repo.saveBudget({ categoryId: cats[cat], period: 'monthly', limit: m(limit), anchor, rollover: false }, today);
  }
  await repo.saveBudget({ categoryId: null, period: 'monthly', limit: m(30000), anchor, rollover: false }, today);
  const rule = (name: string, kind: 'bill' | 'subscription' | 'income', amount: number, accountId: string, cat: string, inDays: number) =>
    repo.saveRule({ name, kind, amount: m(amount), accountId, categoryId: cats[cat], frequency: 'monthly', interval: 1, anchor: addDays(today, inDays), endDate: null, autoPost: false }, today);
  await rule('Internet', 'bill', 1699, bank, 'Bills', 0);
  await rule('Music plan', 'subscription', 149, card, 'Fun', 3);
  await rule('Phone plan', 'bill', 999, wallet, 'Bills', 6);
  await rule('Salary', 'income', 16000, bank, 'Salary', 9);
  await rule('Rent', 'bill', 9000, bank, 'Home', 12);
  const g1 = await repo.saveGoal({ name: 'Emergency fund', target: m(90000), targetDate: addMonths(today, 10), color: 2 }, today);
  await repo.addToGoal(g1, m(54000), today);
  const g2 = await repo.saveGoal({ name: 'Beach trip', target: m(18000), targetDate: addMonths(today, 4), color: 1 }, today);
  await repo.addToGoal(g2, m(6500), today);
  const d1 = await repo.saveDebt({ direction: 'i_owe', person: 'Tita Rosa', principal: m(5000), dueDate: addDays(today, 20), note: 'Laptop repair' });
  await repo.payDebt(d1, m(2000), today, '10:00', null);
  await repo.saveDebt({ direction: 'owed_to_me', person: 'Marco', principal: m(1200), dueDate: null, note: 'Concert ticket' });
}
