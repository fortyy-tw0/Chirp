import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe as group, expect, it } from 'vitest';
import { nodeDb, setup, TODAY } from './helpers';
import { csvCell, exportBackup, restoreBackup, toCsv, eraseAll } from '../src/db/backup';
import { migrate } from '../src/db/schema';
import { Repo, ValidationError } from '../src/db/repo';
import { addSampleData, renameOldSample } from '../src/db/sample';
import { totals } from '../src/core/analytics';

group('transactions', () => {
  it('deletes several together, lists them for 30 days and brings them back', async () => {
    const { repo, cash, cats, tx, balance, setToday } = await setup();
    const a = await repo.saveTx(tx({ amount: 100 })), b = await repo.saveTx(tx({ amount: 200 }));
    await repo.saveTx(tx({ type: 'income', amount: 5000 }));
    expect((await repo.txTotals()).find((x) => x.type === 'expense')).toMatchObject({ count: 2, total: 300 });
    expect(await repo.txTotals({ type: 'income' })).toEqual([{ type: 'income', count: 1, total: 5000 }]);
    await repo.deleteMany([a, b]);
    expect(await balance(cash)).toBe(105000);
    expect((await repo.deletedTxs()).map((x) => x.id).sort()).toEqual([a, b].sort());
    await repo.restoreTx(a);
    expect((await repo.deletedTxs()).map((x) => x.id)).toEqual([b]);
    // A bill marked as not paid is no entry to bring back: it can be paid again.
    const rule = await repo.saveRule({ name: 'Net', kind: 'bill', amount: 900, accountId: cash, categoryId: cats.Home, frequency: 'monthly', interval: 1, anchor: TODAY, endDate: null, autoPost: false }, TODAY);
    await repo.payOccurrence(rule, TODAY, TODAY, '12:00');
    setToday('2026-06-16'); await repo.reopenOccurrence(rule, TODAY);
    expect((await repo.deletedTxs()).map((x) => x.id)).toEqual([b]);
    setToday('2026-07-20'); expect(await repo.deletedTxs()).toEqual([]);
  });
  it('moves balances on create, edit, delete and undo', async () => {
    const { repo, cash, bank, tx, balance } = await setup();
    const id = await repo.saveTx(tx({ amount: 2550 }));
    expect(await balance(cash)).toBe(97450);
    await repo.saveTx(tx({ amount: 3000, accountId: bank }), id);
    expect([await balance(cash), await balance(bank)]).toEqual([100000, 497000]);
    await repo.deleteTx(id);
    expect(await balance(bank)).toBe(500000);
    expect(totals(await repo.daily('2026-01-01', '2026-12-31')).expense).toBe(0);
    expect(await repo.tx(id)).toBeNull();
    await repo.restoreTx(id);
    expect(await balance(bank)).toBe(497000);
  });
  it('keeps transfers out of income and spending', async () => {
    const { repo, cash, bank, tx, balance } = await setup();
    await repo.saveTx(tx({ type: 'transfer', accountId: bank, toAccountId: cash, amount: 20000 }));
    expect([await balance(cash), await balance(bank)]).toEqual([120000, 480000]);
    expect(await repo.daily('2026-01-01', '2026-12-31')).toEqual([]);
  });
  it('can turn an expense into a transfer and back', async () => {
    const { repo, cash, bank, cats, tx, balance } = await setup();
    const id = await repo.saveTx(tx());
    await repo.saveTx(tx({ type: 'transfer', toAccountId: bank }), id);
    expect(await balance(bank)).toBe(510000);
    await repo.saveTx(tx({ categoryId: cats.Fun }), id);
    expect([await balance(cash), await balance(bank)]).toEqual([90000, 500000]);
  });
  it('explains invalid input by field', async () => {
    const { repo, cash, cats, tx } = await setup();
    const bad = async (o: object, field: string) => expect(await repo.saveTx(tx(o)).catch((e) => e)).toMatchObject({ field });
    await bad({ amount: 0 }, 'amount');
    await bad({ amount: 1.5 }, 'amount');
    await bad({ amount: 1e15 }, 'amount');
    await bad({ accountId: '' }, 'accountId');
    await bad({ type: 'transfer', toAccountId: cash }, 'toAccountId');
    await bad({ categoryId: cats.Salary }, 'categoryId');
    await bad({ date: '2026-02-30' }, 'date');
    await bad({ date: '2026-07-01' }, 'date');
    await bad({ time: '25:00' }, 'time');
    await bad({ note: 'x'.repeat(201) }, 'note');
    expect(await repo.transactions()).toEqual([]);
  });
  it('saves a batch completely or not at all', async () => {
    const { repo, tx } = await setup();
    await expect(repo.saveMany([tx(), tx({ amount: -1 })])).rejects.toBeInstanceOf(ValidationError);
    expect(await repo.transactions()).toEqual([]);
  });
  it('serialises simultaneous writes', async () => {
    const { repo, cash, tx, balance } = await setup();
    await Promise.all(Array.from({ length: 50 }, () => repo.saveTx(tx({ amount: 1 }))));
    expect(await balance(cash)).toBe(99950);
  });
  it('filters and searches, treating wildcards as text', async () => {
    const { repo, bank, cats, tx } = await setup();
    await repo.saveTx(tx({ note: '100% juice' }));
    await repo.saveTx(tx({ note: 'Bus', categoryId: cats.Transport, accountId: bank, date: '2026-06-01' }));
    const n = async (f: object) => (await repo.transactions(f)).length;
    expect([await n({ search: '%' }), await n({ search: 'bus bank' }), await n({ search: 'zzz' }), await n({ accountId: bank }), await n({ categoryId: cats.Food }), await n({ from: '2026-06-02' }), await n({ type: 'income' })]).toEqual([1, 1, 0, 1, 1, 1, 0]);
  });
});

group('currencies', () => {
  it('locks the rate used when the entry was made', async () => {
    const { repo, tx } = await setup();
    const usd = await repo.saveAccount({ name: 'Dollars', type: 'bank', currency: 'USD', opening: 10000, color: 0, rate: '50' });
    const id = await repo.saveTx(tx({ accountId: usd, amount: 1000 }));
    await repo.setRate('USD', '60');
    expect((await repo.tx(id))!.base).toBe(50000);
    await repo.saveTx(tx({ accountId: usd, amount: 2000 }), id);
    expect((await repo.tx(id))!.base).toBe(100000);
    expect((await repo.accountsWithBase()).find((a) => a.id === usd)).toMatchObject({ balance: 8000, baseBalance: 480000 });
  });
  it('records both sides of a cross-currency transfer', async () => {
    const { repo, cash, tx, balance } = await setup();
    const usd = await repo.saveAccount({ name: 'Dollars', type: 'bank', currency: 'USD', opening: 0, color: 0, rate: '50' });
    await expect(repo.saveTx(tx({ type: 'transfer', toAccountId: usd, amount: 50000 }))).rejects.toMatchObject({ field: 'toAmount' });
    await repo.saveTx(tx({ type: 'transfer', toAccountId: usd, amount: 50000, toAmount: 985 }));
    expect([await balance(cash), await balance(usd)]).toEqual([50000, 985]);
  });
  it('needs a rate, and locks currency after use', async () => {
    const { repo, cash, tx } = await setup();
    await expect(repo.saveAccount({ name: 'E', type: 'bank', currency: 'EUR', opening: 0, color: 0 })).rejects.toMatchObject({ field: 'rate' });
    await repo.saveTx(tx());
    await expect(repo.saveAccount({ name: 'Cash', type: 'cash', currency: 'USD', opening: 0, color: 0, rate: '50' }, cash)).rejects.toMatchObject({ field: 'currency' });
  });
});

group('budgets', () => {
  const get = async (r: Repo, day = TODAY) => (await r.budgets(day))[0];
  it('tracks spending including subcategories, edits and deletes', async () => {
    const { repo, cats, tx } = await setup();
    const sub = await repo.saveCategory({ name: 'Coffee', kind: 'expense', icon: 'cafe', color: 1, parentId: cats.Food });
    await repo.saveBudget({ categoryId: cats.Food, period: 'monthly', limit: 20000, anchor: '2026-06-01', rollover: false }, TODAY);
    await repo.saveTx(tx({ amount: 5000 }));
    const id = await repo.saveTx(tx({ amount: 16000, categoryId: sub }));
    await repo.saveTx(tx({ amount: 9999, categoryId: cats.Fun }));
    await repo.saveTx(tx({ amount: 9999, date: '2026-05-31' }));
    expect((await get(repo)).status).toMatchObject({ spent: 21000, state: 'over', remaining: -1000 });
    await repo.deleteTx(id);
    expect((await get(repo)).status).toMatchObject({ spent: 5000, state: 'ok' });
  });
  it('keeps old limits when the limit changes', async () => {
    const { repo, cats, tx } = await setup();
    const b = { categoryId: cats.Food, period: 'monthly' as const, anchor: '2026-06-01', rollover: true };
    const id = await repo.saveBudget({ ...b, limit: 20000 }, TODAY);
    await repo.saveTx(tx({ amount: 12000 }));
    await repo.saveBudget({ ...b, limit: 50000 }, '2026-07-05', id);
    await repo.ensureBudgetPeriods('2026-08-01');
    const now = await get(repo, '2026-07-05');
    expect(now.history).toMatchObject([{ limit: 20000, spent: 12000 }]);
    expect(now.status).toMatchObject({ limit: 50000, carried: 8000, allocated: 58000 });
    expect((await get(repo, '2026-08-01')).status.carried).toBe(58000);
  });
  it('allows one budget per category and one overall', async () => {
    const { repo, tx } = await setup();
    const all = { categoryId: null, period: 'weekly' as const, limit: 50000, anchor: '2026-06-15', rollover: false };
    await repo.saveBudget(all, TODAY);
    await expect(repo.saveBudget(all, TODAY)).rejects.toMatchObject({ field: 'categoryId' });
    await repo.saveTx(tx({ categoryId: null }));
    expect((await get(repo)).status.spent).toBe(10000);
  });
});

group('recurring', () => {
  const rule = (accountId: string, categoryId: string, o = {}) => ({ name: 'Rent', kind: 'bill' as const, amount: 1000, accountId, categoryId, frequency: 'monthly' as const, interval: 1, anchor: '2026-06-30', endDate: null, autoPost: true, ...o });
  it('catches up once after the app was closed for months', async () => {
    const { repo, cash, cats, setToday, balance } = await setup();
    await repo.saveRule(rule(cash, cats.Home), TODAY);
    expect(await repo.postAutomatic(TODAY)).toBe(0);
    setToday('2026-09-01');
    const counts = await Promise.all([repo.postAutomatic('2026-09-01'), repo.postAutomatic('2026-09-01')]);
    expect(counts[0] + counts[1]).toBe(3);
    expect((await repo.transactions()).map((t) => t.localDate)).toEqual(['2026-08-30', '2026-07-30', '2026-06-30']);
    expect(await balance(cash)).toBe(97000);
    expect(await repo.postAutomatic('2026-09-01')).toBe(0);
  });
  it('does not recreate an entry the person deleted', async () => {
    const { repo, cash, cats } = await setup();
    await repo.saveRule(rule(cash, cats.Home, { anchor: TODAY }), TODAY);
    await repo.postAutomatic(TODAY);
    await repo.deleteTx((await repo.transactions())[0].id);
    expect(await repo.postAutomatic(TODAY)).toBe(0);
  });
  it('waits for confirmation, survives a double tap, and can be undone', async () => {
    const { repo, cash, cats, balance } = await setup();
    const id = await repo.saveRule(rule(cash, cats.Home, { anchor: TODAY, autoPost: false }), TODAY);
    expect(await repo.postAutomatic(TODAY)).toBe(0);
    expect(await repo.due(TODAY)).toHaveLength(1);
    await Promise.all([repo.payOccurrence(id, TODAY, TODAY, '10:00'), repo.payOccurrence(id, TODAY, TODAY, '10:00')]);
    expect(await balance(cash)).toBe(99000);
    await repo.reopenOccurrence(id, TODAY);
    expect([await balance(cash), (await repo.due(TODAY)).length]).toEqual([100000, 1]);
    await repo.skipOccurrence(id, TODAY);
    expect([await balance(cash), (await repo.due(TODAY)).length]).toEqual([100000, 0]);
  });
  it('never back-fills from an old start date', async () => {
    const { repo, cash, cats } = await setup();
    const id = await repo.saveRule(rule(cash, cats.Home, { anchor: '2024-01-15' }), TODAY);
    expect(await repo.postAutomatic(TODAY)).toBe(1);
    await repo.saveRule(rule(cash, cats.Home, { anchor: '2023-01-10' }), TODAY, id);
    expect((await repo.due('2026-07-31')).map((d) => d.date)).toEqual(['2026-07-10']);
  });
});

group('goals and debts', () => {
  it('goals cannot go below zero and do not move balances', async () => {
    const { repo, cash, balance } = await setup();
    const id = await repo.saveGoal({ name: 'Trip', target: 10000, targetDate: '2026-12-01', color: 0 }, TODAY);
    await repo.addToGoal(id, 4000, TODAY);
    await repo.addToGoal(id, -1000, TODAY);
    expect((await repo.goals())[0].saved).toBe(3000);
    await expect(repo.addToGoal(id, -3001, TODAY)).rejects.toThrow('more than you saved');
    expect(await balance(cash)).toBe(100000);
  });
  it('debt payments move cash but are not spending', async () => {
    const { repo, cash, balance } = await setup();
    const id = await repo.saveDebt({ direction: 'i_owe', person: 'Ana', principal: 5000, dueDate: null, note: '' });
    await repo.payDebt(id, 2000, TODAY, '10:00', cash);
    expect([await balance(cash), (await repo.debts())[0].paid]).toEqual([98000, 2000]);
    expect(await repo.daily('2026-01-01', '2026-12-31')).toEqual([]);
    await expect(repo.payDebt(id, 3001, TODAY, '10:00', cash)).rejects.toMatchObject({ field: 'amount' });
    const t = (await repo.transactions())[0];
    await repo.deleteTx(t.id);
    expect([await balance(cash), (await repo.debts())[0].paid]).toEqual([100000, 0]);
    await repo.restoreTx(t.id);
    expect((await repo.debts())[0].paid).toBe(2000);
    await repo.deleteDebtPayment((await repo.debtPayments(id))[0].id);
    expect([await balance(cash), (await repo.debts())[0].paid]).toEqual([100000, 0]);
  });
  it('restoring a deleted payment cannot overpay a debt', async () => {
    const { repo, cash } = await setup();
    const id = await repo.saveDebt({ direction: 'owed_to_me', person: 'Bo', principal: 5000, dueDate: null, note: '' });
    await repo.payDebt(id, 5000, TODAY, '10:00', cash);
    const t = (await repo.transactions())[0];
    await repo.deleteTx(t.id);
    await repo.payDebt(id, 5000, TODAY, '10:00', cash);
    await expect(repo.restoreTx(t.id)).rejects.toThrow('already');
  });
});

group('accounts and categories', () => {
  it('archives only when nothing depends on it', async () => {
    const { repo, cash, bank, cats, tx } = await setup();
    await expect(repo.archiveAccount(cash)).rejects.toThrow('zero');
    await repo.saveTx(tx({ type: 'transfer', accountId: cash, toAccountId: bank, amount: 100000 }));
    await repo.archiveAccount(cash);
    expect((await repo.accounts()).map((a) => a.id)).toEqual([bank]);
    expect(await repo.transactions()).toHaveLength(1);
    await expect(repo.deleteTx((await repo.transactions())[0].id)).rejects.toThrow('archived');
    await repo.saveBudget({ categoryId: cats.Food, period: 'monthly', limit: 1, anchor: TODAY, rollover: false }, TODAY);
    await expect(repo.archiveCategory(cats.Food)).rejects.toThrow('budget');
  });
  it('keeps categories unique and one level deep', async () => {
    const { repo, cats } = await setup();
    const c = { kind: 'expense' as const, icon: 'x', color: 0 };
    await expect(repo.saveCategory({ ...c, name: 'food' })).rejects.toMatchObject({ field: 'name' });
    const sub = await repo.saveCategory({ ...c, name: 'Tea', parentId: cats.Food });
    await expect(repo.saveCategory({ ...c, name: 'Iced', parentId: sub })).rejects.toMatchObject({ field: 'parentId' });
    await expect(repo.saveCategory({ ...c, name: 'Food', parentId: cats.Fun }, cats.Food)).rejects.toMatchObject({ field: 'parentId' });
  });
  it('saves a dragged order, ignoring strangers and keeping newcomers', async () => {
    const { repo, cash, bank } = await setup();
    const late = await repo.saveAccount({ name: 'Late', type: 'cash', currency: 'PHP', opening: 0, color: 0 });
    await repo.orderAccounts([bank, 'gone', cash, bank]);
    expect((await repo.accounts()).map((a) => a.id)).toEqual([bank, cash, late]);
  });
  it('keeps a maintaining balance only where it makes sense', async () => {
    const { repo } = await setup();
    const base = { currency: 'PHP', opening: 500000, color: 0 };
    const id = await repo.saveAccount({ ...base, name: 'Keeps', type: 'bank', minBalance: 300000 });
    expect((await repo.accounts()).find((a) => a.id === id)!.minBalance).toBe(300000);
    await repo.saveAccount({ ...base, name: 'Keeps', type: 'cash', minBalance: 300000 }, id);
    expect((await repo.accounts()).find((a) => a.id === id)!.minBalance).toBeNull();
    await expect(repo.saveAccount({ ...base, name: 'Bad', type: 'bank', minBalance: 0 })).rejects.toThrow('above zero');
  });
  it('stores a QR picture and refuses anything else', async () => {
    const { repo, bank } = await setup();
    const png = 'data:image/png;base64,iVBORw0KGgo=';
    await repo.setAccountQr(bank, png);
    expect(await repo.accountQr(bank)).toBe(png);
    expect((await repo.accounts()).find((a) => a.id === bank)!.hasQr).toBe(1);
    await expect(repo.setAccountQr(bank, 'data:text/html;base64,AAAA')).rejects.toThrow('PNG');
    await expect(repo.setAccountQr(bank, 'data:image/png;base64,' + 'A'.repeat(3_000_001))).rejects.toThrow('too large');
    await repo.setAccountQr(bank, null);
    expect(await repo.accountQr(bank)).toBeNull();
  });
  it('deletes an account without changing what the others hold', async () => {
    const { repo, cash, bank } = await setup();
    const day = '2026-03-10';
    await repo.saveTx({ type: 'transfer', amount: 12345, accountId: bank, toAccountId: cash, note: '', date: day, time: '10:00' });
    await repo.saveTx({ type: 'transfer', amount: 2300, accountId: cash, toAccountId: bank, note: '', date: day, time: '11:00' });
    await repo.saveTx({ type: 'expense', amount: 500, accountId: cash, note: 'stays', date: day, time: '12:00' });
    const gone = await repo.saveTx({ type: 'transfer', amount: 777, accountId: bank, toAccountId: cash, note: '', date: day, time: '13:00' });
    await repo.deleteTx(gone);
    const before = (await repo.accounts()).find((a) => a.id === cash)!.balance;
    await repo.deleteAccount(bank);
    const left = await repo.accounts();
    expect(left.map((a) => a.id)).toEqual([cash]);
    expect(left[0].balance).toBe(before);
    expect((await repo.transactions()).map((x) => x.note)).toEqual(['stays']);
    await expect(repo.deleteAccount(bank)).rejects.toThrow('no longer exists');
  });
  it('keeps the chosen bank, and refuses anything else', async () => {
    const { repo } = await setup();
    const base = { name: 'Allowance', type: 'ewallet', currency: 'PHP', opening: 0, color: 0 } as const;
    const id = await repo.saveAccount({ ...base, brand: 'gcash' });
    const read = async () => (await repo.accounts()).find((a) => a.id === id)!.brand;
    expect(await read()).toBe('gcash');
    await repo.saveAccount({ ...base, brand: '' }, id); expect(await read()).toBe('');
    await repo.saveAccount(base, id); expect(await read()).toBeNull();
    await expect(repo.saveAccount({ ...base, brand: '../x' }, id)).rejects.toThrow('from the list');
  });
  it('reorders', async () => { const { repo, cash, bank } = await setup(); await repo.moveAccount(bank, -1); expect((await repo.accounts()).map((a) => a.id)).toEqual([bank, cash]); });
});

group('persistence and backup', () => {
  it('survives closing and reopening the file', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'chirp-'));
    try {
      const a = await setup('PHP', join(dir, 'x.db'));
      await a.repo.saveTx(a.tx({ note: 'kept' }));
      a.db.close();
      const db = nodeDb(join(dir, 'x.db'));
      await migrate(db);
      expect((await (await Repo.open(db))!.transactions())[0].note).toBe('kept');
      db.close();
    } finally { rmSync(dir, { recursive: true }); }
  });
  it('restores an identical copy', async () => {
    const { db, repo } = await setup();
    await addSampleData2(repo);
    const now = new Date('2026-06-15T00:00:00Z');
    const file = await exportBackup(db, now);
    const other = nodeDb();
    await migrate(other);
    await restoreBackup(other, file);
    expect(await exportBackup(other, now)).toBe(file);
    await eraseAll(other);
    expect(await Repo.open(other)).toBeNull();
  });
  it('leaves data alone when a backup is bad', async () => {
    const { db, repo, tx } = await setup();
    await repo.saveTx(tx());
    const good = await exportBackup(db);
    const broken = JSON.parse(good);
    broken.tables.transactions[0].account_id = 'missing';
    for (const f of ['{', '{}', JSON.stringify({ ...broken, schema: 99 }), JSON.stringify(broken)]) await expect(restoreBackup(db, f)).rejects.toThrow();
    expect(await repo.transactions()).toHaveLength(1);
  });
  it('writes safe CSV', async () => {
    const { repo, tx } = await setup();
    await repo.saveTx(tx({ note: '=SUM(A1), "hi"', amount: 12345 }));
    const csv = toCsv(await repo.transactions(), 'PHP');
    expect(csv).toContain('"\'=SUM(A1), ""hi"""');
    expect(csv).toContain(',123.45,PHP,');
    expect(csvCell('plain')).toBe('plain');
  });
});

group('assets, stocks and crypto', () => {
  it('keep their kind through an edit and a backup, and count in net worth but not in what can be spent', async () => {
    const { db, repo } = await setup();
    const add = (name: string, type: 'asset' | 'stocks' | 'crypto') => repo.saveAccount({ name, type, currency: 'PHP', opening: 100, minBalance: 50, color: 0 });
    await add('House', 'asset'); await add('Shares', 'stocks'); const c = await add('Coins', 'crypto');
    const kinds = async (r: Repo) => (await r.accounts()).filter((a) => ['House', 'Shares', 'Coins', 'Wallet'].includes(a.name)).map((a) => [a.type, a.minBalance]);
    expect(await kinds(repo)).toEqual([['asset', null], ['stocks', null], ['crypto', null]]);
    const other = nodeDb(); await migrate(other); await restoreBackup(other, await exportBackup(db));
    expect(await kinds((await Repo.open(other))!)).toEqual(await kinds(repo));
    await repo.saveAccount({ name: 'Wallet', type: 'ewallet', currency: 'PHP', opening: 100, color: 0 }, c);
    expect((await kinds(repo))[2]).toEqual(['ewallet', null]);
  });
  it('lists planned items recorded today', async () => {
    const { repo, cash } = await setup();
    const rule = await repo.saveRule({ name: 'Rent', kind: 'bill', amount: 900, accountId: cash, categoryId: null, frequency: 'monthly', interval: 1, anchor: TODAY, endDate: null, autoPost: false }, TODAY);
    expect(await repo.loggedToday(TODAY)).toEqual([]);
    await repo.payOccurrence(rule, TODAY, TODAY, '09:00');
    expect(await repo.loggedToday(TODAY)).toEqual([{ name: 'Rent', ruleId: rule, accountId: cash, date: TODAY, amount: -900, logged: true }]);
    await repo.reopenOccurrence(rule, TODAY);
    expect(await repo.loggedToday(TODAY)).toEqual([]);
  });
});

group('sample data', () => {
  it.each(['PHP', 'JPY', 'KWD'])('is internally consistent in %s', async (base) => {
    const db = nodeDb();
    await migrate(db);
    const repo = await Repo.createUser(db, 'Sam', base, () => new Date(2026, 5, 15, 23));
    await addSampleData(repo, TODAY);
    const list = await repo.accounts();
    const opening = list.reduce((a, x) => a + x.opening, 0);
    const t = totals(await repo.daily('2020-01-01', '2030-01-01'));
    expect(list.reduce((a, x) => a + x.balance, 0)).toBe(opening + t.net);
    expect(list.filter((a) => a.type !== 'credit').every((a) => a.balance >= 0)).toBe(true);
  });
  it('gives an older sample real banks, and leaves changed accounts alone', async () => {
    const db = nodeDb();
    await migrate(db);
    const repo = await Repo.createUser(db, 'Sam', 'PHP');
    const old = await repo.saveAccount({ name: 'Everyday Bank', type: 'bank', currency: 'PHP', opening: 4200, minBalance: 100, color: 0 });
    await repo.saveAccount({ name: 'My savings', type: 'savings', currency: 'PHP', opening: 0, color: 6 });
    await repo.saveAccount({ name: 'Mobile Wallet', type: 'ewallet', currency: 'PHP', opening: 0, color: 2 });
    await repo.saveAccount({ name: 'GCash', type: 'ewallet', currency: 'PHP', opening: 0, color: 2 });
    await renameOldSample(repo); await renameOldSample(repo);
    const list = await repo.accounts();
    expect(list.map((a) => a.name).sort()).toEqual(['BPI', 'GCash', 'Mobile Wallet', 'My savings']);
    expect(list.find((a) => a.id === old)).toMatchObject({ balance: 4200, minBalance: 100, type: 'bank' });
  });
});

async function addSampleData2(repo: Repo) {
  for (const a of await repo.accounts()) await repo.saveAccount({ name: `Old ${a.name}`, type: a.type, currency: a.currency, opening: a.opening, color: 0 }, a.id);
  await addSampleData(repo, TODAY);
}
