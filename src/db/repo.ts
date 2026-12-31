import type {
  Account, AccountInput, AccountType, Budget, BudgetInput, Category, CategoryInput, Debt, DebtInput, DueItem, Goal, GoalInput,
  Rule, RuleInput, Tx, TxFilter, TxInput, User,
} from './types';
import { type Db, type Param, transaction } from './driver';
import { convert, currency, MAX_MINOR, normalizeRate } from '../core/money';
import { addDays, type Day, isDay, localDay, stamp } from '../core/dates';
import { budgetStatus, carryForward, periodFor, type Period, type Range } from '../core/budget';
import { occurrencesBetween, type Schedule } from '../core/recurrence';
import { type DailyRow, type FlowItem, LIQUID } from '../core/analytics';

/** A problem the person can fix. `field` says which input it belongs to. */
export class ValidationError extends Error {
  constructor(public field: string, message: string) { super(message); }
}
const need = (ok: unknown, field: string, message: string) => { if (!ok) throw new ValidationError(field, message); };
const LIABILITY: AccountType[] = ['credit', 'loan'];
/** Kinds added later. They are stored as an investment with a `kind`, because the table's own check on `type` cannot be changed in place. */
const HOLDINGS: AccountType[] = ['asset', 'stocks', 'crypto'];
const stored = (t: AccountType): [string, string | null] => (HOLDINGS.includes(t) ? ['investment', t] : [t, null]);
export const isLiability = (t: AccountType) => LIABILITY.includes(t);

export const DEFAULT_CATEGORIES: { name: string; kind: 'expense' | 'income'; icon: string; color: number }[] = [
  { name: 'Food', kind: 'expense', icon: 'restaurant', color: 1 },
  { name: 'Groceries', kind: 'expense', icon: 'basket', color: 5 },
  { name: 'Transport', kind: 'expense', icon: 'bus', color: 0 },
  { name: 'Bills', kind: 'expense', icon: 'receipt', color: 3 },
  { name: 'Home', kind: 'expense', icon: 'home', color: 2 },
  { name: 'Shopping', kind: 'expense', icon: 'bag-handle', color: 4 },
  { name: 'Fun', kind: 'expense', icon: 'game-controller', color: 6 },
  { name: 'Health', kind: 'expense', icon: 'medkit', color: 7 },
  { name: 'Salary', kind: 'income', icon: 'briefcase', color: 5 },
  { name: 'Freelance', kind: 'income', icon: 'laptop', color: 0 },
  { name: 'Interest', kind: 'income', icon: 'trending-up', color: 2 },
  { name: 'Gifts', kind: 'income', icon: 'gift', color: 4 },
];

const TX_SELECT = `SELECT t.id, t.type, t.account_id accountId, t.to_account_id toAccountId, t.category_id categoryId,
  t.amount_minor amount, t.to_amount_minor toAmount, t.base_minor base, t.fx_rate fxRate, t.note, t.occurred_at occurredAt,
  t.local_date localDate, t.tz_offset_min tzOffsetMin, a.name accountName, a.currency currency, b.name toAccountName, b.currency toCurrency,
  c.name categoryName, c.icon categoryIcon, c.color categoryColor,
  EXISTS (SELECT 1 FROM debt_payments p WHERE p.transaction_id = t.id) isDebtPayment
  FROM transactions t JOIN accounts a ON a.id = t.account_id
  LEFT JOIN accounts b ON b.id = t.to_account_id LEFT JOIN categories c ON c.id = t.category_id`;

export class Repo {
  constructor(private db: Db, private userId: string, public base: string, private now: () => Date = () => new Date()) {}

  // ---- profile ----
  static async open(db: Db, now?: () => Date): Promise<Repo | null> {
    const u = await db.get<{ id: string; base_currency: string }>('SELECT id, base_currency FROM users ORDER BY created_at LIMIT 1');
    return u ? new Repo(db, u.id, u.base_currency, now) : null;
  }
  static async createUser(db: Db, name: string, base: string, now: () => Date = () => new Date()): Promise<Repo> {
    need(name.trim(), 'name', 'Tell us what to call you');
    need(name.trim().length <= 40, 'name', 'Keep it under 40 characters');
    currency(base);
    const id = db.uuid();
    const at = now().toISOString();
    await transaction(db, async () => {
      if (await db.get('SELECT 1 FROM users')) throw new Error('A profile already exists');
      await db.run('INSERT INTO users VALUES (?,?,?,?,?)', [id, name.trim(), base, at, at]);
      let i = 0;
      for (const c of DEFAULT_CATEGORIES) {
        await db.run('INSERT INTO categories (id,user_id,name,kind,icon,color,sort_order,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?)', [db.uuid(), id, c.name, c.kind, c.icon, c.color, i++, at, at]);
      }
    });
    return new Repo(db, id, base, now);
  }
  user = () => this.db.get<User>('SELECT id, display_name displayName, base_currency baseCurrency, created_at createdAt FROM users WHERE id = ?', [this.userId]) as Promise<User>;
  async renameUser(name: string) {
    need(name.trim(), 'name', 'Enter a name');
    need(name.trim().length <= 40, 'name', 'Keep it under 40 characters');
    await this.write(() => this.db.run('UPDATE users SET display_name = ?, updated_at = ? WHERE id = ?', [name.trim(), this.at(), this.userId]));
  }
  async prefs(): Promise<Record<string, string>> {
    const rows = await this.db.all<{ key: string; value: string }>('SELECT key, value FROM preferences WHERE user_id = ?', [this.userId]);
    return Object.fromEntries(rows.map((r) => [r.key, r.value]));
  }
  setPref(key: string, value: string) {
    return this.write(() => this.db.run('INSERT INTO preferences VALUES (?,?,?,?) ON CONFLICT (user_id, key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at', [this.userId, key, value, this.at()]));
  }

  // ---- exchange rates ----
  async rates(): Promise<Record<string, { rate: string; updatedAt: string }>> {
    const rows = await this.db.all<{ currency: string; rate: string; updatedAt: string }>('SELECT currency, rate_to_base rate, updated_at updatedAt FROM exchange_rates WHERE user_id = ?', [this.userId]);
    return Object.fromEntries(rows.map((r) => [r.currency, r]));
  }
  async setRate(code: string, rate: string) {
    currency(code);
    need(code !== this.base, 'rate', 'The main currency always has a rate of 1');
    const clean = normalizeRate(rate);
    await this.write(() => this.putRate(code, clean));
  }
  private putRate(code: string, clean: string) {
    return this.db.run('INSERT INTO exchange_rates VALUES (?,?,?,?) ON CONFLICT (user_id, currency) DO UPDATE SET rate_to_base = excluded.rate_to_base, updated_at = excluded.updated_at', [this.userId, code, clean, this.at()]);
  }
  private async rateFor(code: string): Promise<string> {
    if (code === this.base) return '1';
    const r = await this.db.get<{ r: string }>('SELECT rate_to_base r FROM exchange_rates WHERE user_id = ? AND currency = ?', [this.userId, code]);
    need(r, 'rate', `Set an exchange rate for ${code} first`);
    return r!.r;
  }

  // ---- accounts ----
  async accounts(opts: { archived?: boolean; asOf?: Day } = {}): Promise<Account[]> {
    const cut = opts.asOf ? 'AND local_date <= ?' : '';
    const p: Param[] = opts.asOf ? [opts.asOf] : [];
    return (await this.db.all<Omit<Account, 'baseBalance'>>(
      `SELECT a.id, a.name, COALESCE(a.kind, a.type) type, a.currency, a.opening_minor opening, a.credit_limit_minor creditLimit, a.due_day dueDay, a.min_balance_minor minBalance, a.qr_image IS NOT NULL hasQr, a.color, a.brand, a.archived_at archivedAt,
        a.opening_minor
        + COALESCE((SELECT SUM(CASE WHEN type IN ('income','debt_in') THEN amount_minor ELSE -amount_minor END) FROM transactions WHERE account_id = a.id AND deleted_at IS NULL ${cut}), 0)
        + COALESCE((SELECT SUM(to_amount_minor) FROM transactions WHERE to_account_id = a.id AND deleted_at IS NULL ${cut}), 0) balance
       FROM accounts a WHERE a.user_id = ? AND a.archived_at IS ${opts.archived ? 'NOT NULL' : 'NULL'} ORDER BY a.sort_order, a.created_at`,
      [...p, ...p, this.userId])).map((a) => ({ ...a, baseBalance: 0 })) as Account[];
  }
  /** Accounts with their value in the base currency at the current saved rates. */
  async accountsWithBase(asOf?: Day): Promise<Account[]> {
    const [list, rates] = await Promise.all([this.accounts({ asOf }), this.rates()]);
    return list.map((a) => ({ ...a, baseBalance: convert(a.balance, a.currency, this.base, a.currency === this.base ? '1' : rates[a.currency].rate) }));
  }
  async saveAccount(input: AccountInput, id?: string): Promise<string> {
    const name = input.name.trim();
    need(name, 'name', 'Give the account a name');
    need(name.length <= 40, 'name', 'Keep it under 40 characters');
    currency(input.currency);
    this.checkRange(input.opening, 'opening', true);
    if (input.creditLimit != null) need(Number.isSafeInteger(input.creditLimit) && input.creditLimit > 0, 'creditLimit', 'Enter a limit above zero');
    if (input.dueDay != null) need(Number.isInteger(input.dueDay) && input.dueDay >= 1 && input.dueDay <= 31, 'dueDay', 'Use a day from 1 to 31');
    if (input.minBalance != null) need(Number.isSafeInteger(input.minBalance) && input.minBalance > 0, 'minBalance', 'Enter an amount above zero');
    if (input.brand) need(/^[a-z0-9]{1,30}$/.test(input.brand), 'brand', 'Choose a bank from the list');
    const rate = input.rate && input.currency !== this.base ? normalizeRate(input.rate) : null;
    return this.write(async () => {
      if (rate) await this.putRate(input.currency, rate);
      await this.rateFor(input.currency);
      const dup = await this.db.get('SELECT 1 FROM accounts WHERE user_id = ? AND archived_at IS NULL AND lower(name) = lower(?) AND id <> ?', [this.userId, name, id ?? '']);
      need(!dup, 'name', 'You already have an account with this name');
      const credit = input.type === 'credit' ? input.creditLimit ?? null : null;
      const due = isLiability(input.type) ? input.dueDay ?? null : null;
      const min = isLiability(input.type) || input.type === 'cash' || HOLDINGS.includes(input.type) ? null : input.minBalance ?? null;
      if (id) {
        const old = await this.db.get<{ currency: string }>('SELECT currency FROM accounts WHERE id = ?', [id]);
        need(old, 'name', 'This account no longer exists');
        if (old!.currency !== input.currency) {
          const used = await this.db.get('SELECT 1 FROM transactions WHERE account_id = ? OR to_account_id = ? UNION SELECT 1 FROM recurring_rules WHERE account_id = ?', [id, id, id]);
          need(!used, 'currency', 'Currency is locked once an account has entries');
        }
        await this.db.run('UPDATE accounts SET name=?, type=?, kind=?, currency=?, opening_minor=?, credit_limit_minor=?, due_day=?, min_balance_minor=?, color=?, brand=?, updated_at=? WHERE id=?',
          [name, ...stored(input.type), input.currency, input.opening, credit, due, min, input.color, input.brand ?? null, this.at(), id]);
        return id;
      }
      const nid = this.db.uuid();
      await this.db.run(`INSERT INTO accounts (id,user_id,name,type,kind,currency,opening_minor,credit_limit_minor,due_day,min_balance_minor,color,brand,sort_order,created_at,updated_at)
        VALUES (?,?,?,?,?,?,?,?,?,?,?,?,(SELECT COALESCE(MAX(sort_order),-1)+1 FROM accounts WHERE user_id = ?),?,?)`,
        [nid, this.userId, name, ...stored(input.type), input.currency, input.opening, credit, due, min, input.color, input.brand ?? null, this.userId, this.at(), this.at()]);
      return nid;
    });
  }
  /** Saves the order after a drag. An account missing from `ids`, such as one added meanwhile, goes last. */
  orderAccounts(ids: string[]) {
    return this.write(async () => {
      const now = (await this.accounts()).map((a) => a.id);
      const next = [...new Set(ids)].filter((id) => now.includes(id)).concat(now.filter((id) => !ids.includes(id)));
      for (let n = 0; n < next.length; n++) await this.db.run('UPDATE accounts SET sort_order = ? WHERE id = ?', [n, next[n]]);
    });
  }
  moveAccount(id: string, delta: -1 | 1) {
    return this.write(async () => {
      const ids = (await this.accounts()).map((a) => a.id);
      const i = ids.indexOf(id);
      if (i < 0 || !ids[i + delta]) return;
      [ids[i], ids[i + delta]] = [ids[i + delta], ids[i]];
      for (let n = 0; n < ids.length; n++) await this.db.run('UPDATE accounts SET sort_order = ? WHERE id = ?', [n, ids[n]]);
    });
  }
  accountQr = async (id: string) => (await this.db.get<{ q: string | null }>('SELECT qr_image q FROM accounts WHERE id = ?', [id]))?.q ?? null;
  /** Keeps a picture of the account's own QR code, as a data address, so it can be shown to a payer. */
  async setAccountQr(id: string, image: string | null) {
    if (image !== null) {
      need(/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(image), 'account', 'Choose a PNG, JPEG or WebP picture');
      need(image.length <= 3_000_000, 'account', 'That picture is too large. Crop it to the QR code and try again');
    }
    return this.write(() => this.db.run('UPDATE accounts SET qr_image = ?, updated_at = ? WHERE id = ?', [image, this.at(), id]));
  }
  /** Removes an account with its entries and planned items for good. The starting balances of other accounts absorb their side of its transfers, so what they hold does not change. */
  deleteAccount(id: string) {
    return this.write(async () => {
      need(await this.db.get('SELECT 1 FROM accounts WHERE id = ? AND user_id = ?', [id, this.userId]), 'account', 'This account no longer exists');
      await this.db.run(`UPDATE accounts SET opening_minor = opening_minor
        + COALESCE((SELECT SUM(to_amount_minor) FROM transactions WHERE account_id = ? AND to_account_id = accounts.id AND deleted_at IS NULL), 0)
        - COALESCE((SELECT SUM(amount_minor) FROM transactions WHERE to_account_id = ? AND account_id = accounts.id AND deleted_at IS NULL), 0) WHERE id <> ?`, [id, id, id]);
      await this.db.run('DELETE FROM transactions WHERE account_id = ? OR to_account_id = ?', [id, id]);
      await this.db.run('DELETE FROM recurring_rules WHERE account_id = ?', [id]);
      await this.db.run('DELETE FROM accounts WHERE id = ?', [id]);
    });
  }
  /** Archiving hides an account but keeps its history. It needs a zero balance so net worth never jumps silently. */
  archiveAccount(id: string) {
    return this.write(async () => {
      const a = (await this.accounts()).find((x) => x.id === id);
      need(a, 'account', 'This account no longer exists');
      need(a!.balance === 0, 'account', 'Move or adjust the balance to zero before archiving');
      const rule = await this.db.get('SELECT 1 FROM recurring_rules WHERE account_id = ? AND archived_at IS NULL', [id]);
      need(!rule, 'account', 'A recurring item still uses this account. Change or stop it first');
      await this.db.run('UPDATE accounts SET archived_at = ?, updated_at = ? WHERE id = ?', [this.at(), this.at(), id]);
    });
  }
  restoreAccount(id: string) {
    return this.write(async () => {
      const dup = await this.db.get('SELECT 1 FROM accounts a JOIN accounts b ON lower(a.name) = lower(b.name) AND b.archived_at IS NULL WHERE a.id = ?', [id]);
      need(!dup, 'account', 'Another account now uses this name. Rename that one first');
      await this.db.run('UPDATE accounts SET archived_at = NULL, updated_at = ? WHERE id = ?', [this.at(), id]);
    });
  }

  // ---- categories ----
  categories(includeArchived = false): Promise<Category[]> {
    return this.db.all<Category>(`SELECT id, name, kind, icon, color, parent_id parentId, archived_at archivedAt FROM categories WHERE user_id = ? ${includeArchived ? '' : 'AND archived_at IS NULL'} ORDER BY kind, sort_order, name`, [this.userId]);
  }
  saveCategory(input: CategoryInput, id?: string): Promise<string> {
    const name = input.name.trim();
    need(name, 'name', 'Give the category a name');
    need(name.length <= 30, 'name', 'Keep it under 30 characters');
    return this.write(async () => {
      const dup = await this.db.get('SELECT 1 FROM categories WHERE user_id = ? AND kind = ? AND lower(name) = lower(?) AND archived_at IS NULL AND id <> ?', [this.userId, input.kind, name, id ?? '']);
      need(!dup, 'name', 'You already have a category with this name');
      if (input.parentId) {
        const parent = await this.db.get<{ parent_id: string | null; kind: string }>('SELECT parent_id, kind FROM categories WHERE id = ? AND archived_at IS NULL', [input.parentId]);
        need(parent && parent.kind === input.kind && input.parentId !== id, 'parentId', 'Pick a different parent');
        need(!parent!.parent_id, 'parentId', 'Subcategories go one level deep');
        if (id) need(!(await this.db.get('SELECT 1 FROM categories WHERE parent_id = ? AND archived_at IS NULL', [id])), 'parentId', 'This category has subcategories of its own');
      }
      if (id) {
        const old = await this.db.get<{ kind: string }>('SELECT kind FROM categories WHERE id = ?', [id]);
        need(old?.kind === input.kind, 'kind', 'A category cannot switch between income and expense');
        await this.db.run('UPDATE categories SET name=?, icon=?, color=?, parent_id=?, updated_at=? WHERE id=?', [name, input.icon, input.color, input.parentId ?? null, this.at(), id]);
        return id;
      }
      const nid = this.db.uuid();
      await this.db.run('INSERT INTO categories (id,user_id,parent_id,name,kind,icon,color,sort_order,created_at,updated_at) VALUES (?,?,?,?,?,?,?,(SELECT COALESCE(MAX(sort_order),-1)+1 FROM categories WHERE user_id = ?),?,?)',
        [nid, this.userId, input.parentId ?? null, name, input.kind, input.icon, input.color, this.userId, this.at(), this.at()]);
      return nid;
    });
  }
  /** Past entries keep the category. It only stops being offered. */
  archiveCategory(id: string) {
    return this.write(async () => {
      need(!(await this.db.get('SELECT 1 FROM budgets WHERE category_id = ? AND archived_at IS NULL', [id])), 'category', 'Delete its budget first');
      need(!(await this.db.get('SELECT 1 FROM recurring_rules WHERE category_id = ? AND archived_at IS NULL', [id])), 'category', 'A recurring item still uses this category');
      need(!(await this.db.get('SELECT 1 FROM categories WHERE parent_id = ? AND archived_at IS NULL', [id])), 'category', 'Archive its subcategories first');
      await this.db.run('UPDATE categories SET archived_at = ?, updated_at = ? WHERE id = ?', [this.at(), this.at(), id]);
    });
  }

  // ---- transactions ----
  async transactions(f: TxFilter = {}): Promise<Tx[]> {
    const { where, params } = this.txWhere(f);
    return this.db.all<Tx>(`${TX_SELECT} WHERE ${where} ORDER BY t.local_date DESC, t.occurred_at DESC, t.created_at DESC, t.id LIMIT ? OFFSET ?`, [...params, f.limit ?? 100000, f.offset ?? 0]);
  }
  private txWhere(f: TxFilter) {
    const w = ['t.user_id = ?', 't.deleted_at IS NULL'];
    const params: Param[] = [this.userId];
    const add = (sql: string, ...p: Param[]) => { w.push(sql); params.push(...p); };
    if (f.from) add('t.local_date >= ?', f.from);
    if (f.to) add('t.local_date <= ?', f.to);
    if (f.type === 'debt') add("t.type IN ('debt_in','debt_out')");
    else if (f.type) add('t.type = ?', f.type);
    if (f.accountId) add('(t.account_id = ? OR t.to_account_id = ?)', f.accountId, f.accountId);
    if (f.categoryId) add('(t.category_id = ? OR c.parent_id = ?)', f.categoryId, f.categoryId);
    for (const word of f.search?.trim().split(/\s+/).filter(Boolean) ?? []) {
      const like = `%${word.replace(/[\\%_]/g, '\\$&')}%`;
      add("(t.note LIKE ? ESCAPE '\\' OR c.name LIKE ? ESCAPE '\\' OR a.name LIKE ? ESCAPE '\\' OR b.name LIKE ? ESCAPE '\\')", like, like, like, like);
    }
    return { where: w.join(' AND '), params };
  }
  tx = (id: string) => this.db.get<Tx>(`${TX_SELECT} WHERE t.id = ? AND t.user_id = ? AND t.deleted_at IS NULL`, [id, this.userId]);

  saveTx(input: TxInput, id?: string): Promise<string> { return this.write(() => this.putTx(input, id)); }
  /** Saves several entries together. If one is invalid, none are saved. */
  saveMany(inputs: TxInput[]): Promise<string[]> {
    return this.write(async () => { const ids: string[] = []; for (const i of inputs) ids.push(await this.putTx(i)); return ids; });
  }
  private async putTx(input: TxInput, id?: string): Promise<string> {
    this.checkRange(input.amount, 'amount');
    need(isDay(input.date), 'date', 'Pick a valid date');
    // One day of slack covers someone who logs an entry and then flies west.
    need(input.date <= addDays(localDay(this.now()), 1), 'date', 'Entries cannot be in the future. Add it under Planned instead');
    need(/^([01]\d|2[0-3]):[0-5]\d$/.test(input.time), 'time', 'Pick a valid time');
    const note = input.note.trim();
    need(note.length <= 200, 'note', 'Keep notes under 200 characters');
    const old = id ? await this.db.get<{ type: string; account_id: string; to_account_id: string | null; category_id: string | null; amount_minor: number; fx_rate: string; local_date: string }>('SELECT * FROM transactions WHERE id = ? AND deleted_at IS NULL', [id]) : null;
    if (id) {
      need(old, 'amount', 'This entry was deleted');
      const linked = await this.db.get<{ amount_minor: number }>('SELECT amount_minor FROM debt_payments WHERE transaction_id = ?', [id]);
      need(!linked && !old!.type.startsWith('debt'), 'amount', 'Edit this payment from its debt instead');
    }
    const acct = async (aid: string | null | undefined, field: string, was: string | null | undefined) => {
      need(aid, field, 'Choose an account');
      const a = await this.db.get<{ currency: string; archived_at: string | null }>('SELECT currency, archived_at FROM accounts WHERE id = ? AND user_id = ?', [aid!, this.userId]);
      need(a && (!a.archived_at || aid === was), field, 'Choose an active account');
      return a!;
    };
    const from = await acct(input.accountId, 'accountId', old?.account_id);
    let toAmount: number | null = null;
    let categoryId = input.categoryId ?? null;
    if (input.type === 'transfer') {
      const to = await acct(input.toAccountId, 'toAccountId', old?.to_account_id);
      need(input.toAccountId !== input.accountId, 'toAccountId', 'Choose two different accounts');
      toAmount = from.currency === to.currency ? input.amount : input.toAmount ?? 0;
      this.checkRange(toAmount, 'toAmount');
      categoryId = null;
    } else if (categoryId) {
      const c = await this.db.get<{ kind: string; archived_at: string | null }>('SELECT kind, archived_at FROM categories WHERE id = ?', [categoryId]);
      need(c?.kind === input.type && (!c.archived_at || categoryId === old?.category_id), 'categoryId', 'Choose a category that matches this entry');
    }
    // An edit keeps the rate it was recorded with unless the account changed, so old reports stay put.
    const rate = old && old.account_id === input.accountId ? old.fx_rate : await this.rateFor(from.currency);
    const base = convert(input.amount, from.currency, this.base, rate);
    const [h, m] = input.time.split(':').map(Number);
    const s = stamp(input.date, h, m);
    const vals: Param[] = [input.type, input.accountId, input.type === 'transfer' ? input.toAccountId! : null, categoryId, input.amount, toAmount, base, rate, note, s.occurredAt, s.localDate, s.tzOffsetMin];
    if (id) {
      await this.db.run('UPDATE transactions SET type=?,account_id=?,to_account_id=?,category_id=?,amount_minor=?,to_amount_minor=?,base_minor=?,fx_rate=?,note=?,occurred_at=?,local_date=?,tz_offset_min=?,updated_at=? WHERE id=?', [...vals, this.at(), id]);
      await this.checkArchived();
      return id;
    }
    return this.insertTx(vals);
  }
  private async insertTx(vals: Param[]): Promise<string> {
    const id = this.db.uuid();
    await this.db.run('INSERT INTO transactions (type,account_id,to_account_id,category_id,amount_minor,to_amount_minor,base_minor,fx_rate,note,occurred_at,local_date,tz_offset_min,id,user_id,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)', [...vals, id, this.userId, this.at(), this.at()]);
    return id;
  }
  /** How many entries of each type a filter finds, and what they add up to in the base currency. */
  txTotals(f: TxFilter = {}): Promise<{ type: Tx['type']; count: number; total: number }[]> {
    const { where, params } = this.txWhere(f);
    return this.db.all(`SELECT type, COUNT(*) count, SUM(base) total FROM (${TX_SELECT} WHERE ${where}) GROUP BY type`, params);
  }
  /** Entries deleted by hand in the last 30 days, latest first. Undoing a bill or debt payment does not touch `updated_at`, so those stay out: bringing them back could pay twice. */
  deletedTxs(): Promise<Tx[]> {
    const since = new Date(Date.parse(this.at()) - 30 * 86_400_000).toISOString();
    return this.db.all<Tx>(`${TX_SELECT} WHERE t.user_id = ? AND t.deleted_at >= ? AND t.updated_at >= t.deleted_at ORDER BY t.deleted_at DESC, t.id`, [this.userId, since]);
  }
  /** Deletes several entries together. If one cannot go, none do. */
  deleteMany(ids: string[]) {
    return this.write(async () => {
      const now = this.at();
      for (const id of ids) await this.db.run('UPDATE transactions SET deleted_at = ?, updated_at = ? WHERE id = ? AND deleted_at IS NULL', [now, now, id]);
      await this.checkArchived();
    });
  }
  /** Soft delete. Every total ignores the row at once, and `restoreTx` brings it back unchanged. */
  deleteTx(id: string) {
    return this.write(async () => {
      await this.db.run('UPDATE transactions SET deleted_at = ?, updated_at = ? WHERE id = ? AND deleted_at IS NULL', [this.at(), this.at(), id]);
      await this.checkArchived();
    });
  }
  restoreTx(id: string) {
    return this.write(async () => {
      await this.db.run('UPDATE transactions SET deleted_at = NULL, updated_at = ? WHERE id = ?', [this.at(), id]);
      need(!(await this.debts()).some((d) => d.paid > d.principal), 'amount', 'This debt is already paid by another payment');
      await this.checkArchived();
    });
  }
  /** Archived accounts are left out of net worth, so they must always hold exactly zero. */
  private async checkArchived() {
    need((await this.accounts({ archived: true })).every((a) => a.balance === 0), 'accountId', 'This entry belongs to an archived account. Restore the account first');
  }

  daily(from: Day, to: Day): Promise<DailyRow[]> {
    return this.db.all<DailyRow>(`SELECT local_date date, type, category_id categoryId, SUM(base_minor) total, COUNT(*) count FROM transactions
      WHERE user_id = ? AND deleted_at IS NULL AND type IN ('income','expense') AND local_date BETWEEN ? AND ? GROUP BY local_date, type, category_id`, [this.userId, from, to]);
  }
  async firstDay(): Promise<Day | null> {
    return (await this.db.get<{ d: Day | null }>('SELECT MIN(local_date) d FROM transactions WHERE user_id = ? AND deleted_at IS NULL', [this.userId]))!.d;
  }
  async loggedDays(from: Day): Promise<Day[]> {
    return (await this.db.all<{ d: Day }>('SELECT DISTINCT local_date d FROM transactions WHERE user_id = ? AND deleted_at IS NULL AND local_date >= ?', [this.userId, from])).map((r) => r.d);
  }
  /** Distinct recent entries, for one-tap repeats and learning which category a note belongs to. */
  recent(type: 'expense' | 'income' | 'transfer', limit = 6): Promise<Tx[]> {
    return this.db.all<Tx>(`${TX_SELECT} WHERE t.user_id = ? AND t.deleted_at IS NULL AND t.type = ? AND t.note <> '' AND a.archived_at IS NULL AND (c.id IS NULL OR c.archived_at IS NULL)
      AND NOT EXISTS (SELECT 1 FROM transactions n WHERE n.user_id = t.user_id AND n.deleted_at IS NULL AND n.type = t.type AND lower(n.note) = lower(t.note) AND (n.occurred_at > t.occurred_at OR (n.occurred_at = t.occurred_at AND n.id > t.id)))
      ORDER BY t.occurred_at DESC LIMIT ?`, [this.userId, type, limit]);
  }
  async noteHistory(): Promise<Record<string, string>> {
    const rows = await this.db.all<{ n: string; c: string }>("SELECT lower(note) n, category_id c FROM transactions WHERE user_id = ? AND deleted_at IS NULL AND note <> '' AND category_id IS NOT NULL ORDER BY occurred_at DESC LIMIT 1000", [this.userId]);
    const out: Record<string, string> = Object.create(null);
    for (const r of rows) out[r.n] ??= r.c;
    return out;
  }

  // ---- budgets ----
  async budgets(today: Day, alertAt = 80): Promise<Budget[]> {
    const rows = await this.db.all<{ id: string; categoryId: string | null; period: Period; limit: number; anchor: Day; rollover: number; name: string | null; icon: string | null; color: number | null }>(
      `SELECT b.id, b.category_id categoryId, b.period, b.limit_minor "limit", b.anchor_date anchor, b.rollover, c.name, c.icon, c.color
       FROM budgets b LEFT JOIN categories c ON c.id = b.category_id WHERE b.user_id = ? AND b.archived_at IS NULL ORDER BY b.category_id IS NOT NULL, c.sort_order`, [this.userId]);
    const out: Budget[] = [];
    for (const b of rows) {
      const range = periodFor(b.period, b.anchor, today);
      const stored = await this.db.all<Range & { limit: number }>('SELECT start_date start, end_date "end", limit_minor "limit" FROM budget_periods WHERE budget_id = ? AND start_date < ? ORDER BY start_date', [b.id, range.start]);
      const history = await Promise.all(stored.map(async (p) => ({ ...p, spent: await this.spent(b.categoryId, p) })));
      const carried = b.rollover ? carryForward(history) : 0;
      out.push({
        id: b.id, categoryId: b.categoryId, name: b.name ?? 'All spending', icon: b.icon ?? 'wallet', color: b.color, period: b.period, limit: b.limit, anchor: b.anchor, rollover: !!b.rollover,
        range, history: history.slice(-6), status: budgetStatus(b.limit, carried, await this.spent(b.categoryId, range), range, today, alertAt),
      });
    }
    return out;
  }
  /** Freezes the limit for each finished and current period, so changing a limit never rewrites the past. */
  ensureBudgetPeriods(today: Day) { return this.write(() => this.putPeriods(today)); }
  private async putPeriods(today: Day) {
    const rows = await this.db.all<{ id: string; period: Period; limit_minor: number; anchor_date: Day }>('SELECT * FROM budgets WHERE user_id = ? AND archived_at IS NULL', [this.userId]);
    for (const b of rows) {
      const last = await this.db.get<{ e: Day | null }>('SELECT MAX(end_date) e FROM budget_periods WHERE budget_id = ?', [b.id]);
      let day = last?.e ? addDays(last.e, 1) : periodFor(b.period, b.anchor_date, today).start;
      while (day <= today) {
        const r = periodFor(b.period, b.anchor_date, day);
        await this.db.run('INSERT OR IGNORE INTO budget_periods VALUES (?,?,?,?,?,?)', [this.db.uuid(), b.id, r.start, r.end, b.limit_minor, this.at()]);
        day = addDays(r.end, 1);
      }
    }
  }
  private async spent(categoryId: string | null, r: Range): Promise<number> {
    const cat = categoryId ? 'AND category_id IN (SELECT id FROM categories WHERE id = ? OR parent_id = ?)' : '';
    const row = await this.db.get<{ s: number }>(`SELECT COALESCE(SUM(base_minor),0) s FROM transactions WHERE user_id = ? AND deleted_at IS NULL AND type = 'expense' AND local_date BETWEEN ? AND ? ${cat}`,
      [this.userId, r.start, r.end, ...(categoryId ? [categoryId, categoryId] : [])]);
    return row!.s;
  }
  saveBudget(input: BudgetInput, today: Day, id?: string): Promise<string> {
    this.checkRange(input.limit, 'limit');
    need(isDay(input.anchor), 'anchor', 'Pick a valid start date');
    return this.write(async () => {
      const dup = await this.db.get("SELECT 1 FROM budgets WHERE user_id = ? AND ifnull(category_id,'*') = ? AND archived_at IS NULL AND id <> ?", [this.userId, input.categoryId ?? '*', id ?? '']);
      need(!dup, 'categoryId', 'This category already has a budget');
      if (input.categoryId) need(await this.db.get("SELECT 1 FROM categories WHERE id = ? AND kind = 'expense' AND archived_at IS NULL", [input.categoryId]), 'categoryId', 'Choose an expense category');
      const nid = id ?? this.db.uuid();
      if (id) {
        await this.putPeriods(today);
        const old = await this.db.get<{ period: string; anchor_date: string }>('SELECT period, anchor_date FROM budgets WHERE id = ?', [id]);
        need(old, 'limit', 'This budget no longer exists');
        await this.db.run('UPDATE budgets SET category_id=?, period=?, limit_minor=?, anchor_date=?, rollover=?, updated_at=? WHERE id=?', [input.categoryId, input.period, input.limit, input.anchor, input.rollover ? 1 : 0, this.at(), id]);
        const cur = periodFor(input.period, input.anchor, today);
        // A new rhythm replaces overlapping periods; a new limit applies from the current period on.
        if (old!.period !== input.period || old!.anchor_date !== input.anchor) await this.db.run('DELETE FROM budget_periods WHERE budget_id = ?', [id]);
        await this.db.run('UPDATE budget_periods SET limit_minor = ? WHERE budget_id = ? AND start_date = ?', [input.limit, id, cur.start]);
      } else {
        await this.db.run('INSERT INTO budgets (id,user_id,category_id,period,limit_minor,anchor_date,rollover,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?)', [nid, this.userId, input.categoryId, input.period, input.limit, input.anchor, input.rollover ? 1 : 0, this.at(), this.at()]);
      }
      await this.putPeriods(today);
      return nid;
    });
  }
  deleteBudget = (id: string) => this.write(() => this.db.run('UPDATE budgets SET archived_at = ?, updated_at = ? WHERE id = ?', [this.at(), this.at(), id]));

  // ---- recurring ----
  rules(): Promise<Rule[]> {
    return this.db.all<Rule>(`SELECT r.id, r.name, r.kind, r.amount_minor amount, r.account_id accountId, r.category_id categoryId, r.frequency, r.interval, r.anchor_date anchor, r.active_from activeFrom,
      r.end_date endDate, r.auto_post autoPost, a.name accountName, a.currency, c.icon, c.color FROM recurring_rules r JOIN accounts a ON a.id = r.account_id LEFT JOIN categories c ON c.id = r.category_id
      WHERE r.user_id = ? AND r.archived_at IS NULL ORDER BY r.name COLLATE NOCASE`, [this.userId]);
  }
  saveRule(input: RuleInput, today: Day, id?: string): Promise<string> {
    const name = input.name.trim();
    need(name, 'name', 'Give it a name');
    need(name.length <= 60, 'name', 'Keep it under 60 characters');
    this.checkRange(input.amount, 'amount');
    need(isDay(input.anchor), 'anchor', 'Pick a valid date');
    need(Number.isInteger(input.interval) && input.interval >= 1 && input.interval <= 99, 'interval', 'Use a number from 1 to 99');
    need(!input.endDate || (isDay(input.endDate) && input.endDate >= input.anchor), 'endDate', 'End date must be after the first date');
    return this.write(async () => {
      need(await this.db.get('SELECT 1 FROM accounts WHERE id = ? AND archived_at IS NULL', [input.accountId]), 'accountId', 'Choose an account');
      const kind = input.kind === 'income' ? 'income' : 'expense';
      if (input.categoryId) need(await this.db.get('SELECT 1 FROM categories WHERE id = ? AND kind = ? AND archived_at IS NULL', [input.categoryId, kind]), 'categoryId', 'Choose a matching category');
      const v: Param[] = [name, input.kind, input.amount, input.accountId, input.categoryId, input.frequency, input.interval, input.anchor, input.endDate, input.autoPost ? 1 : 0];
      if (id) {
        const old = await this.db.get<{ frequency: string; interval: number; anchor_date: Day }>('SELECT * FROM recurring_rules WHERE id = ? AND archived_at IS NULL', [id]);
        need(old, 'name', 'This item no longer exists');
        // Changing the dates starts a fresh schedule today. It must not back-fill history.
        const moved = old!.frequency !== input.frequency || old!.interval !== input.interval || old!.anchor_date !== input.anchor;
        await this.db.run(`UPDATE recurring_rules SET name=?,kind=?,amount_minor=?,account_id=?,category_id=?,frequency=?,interval=?,anchor_date=?,end_date=?,auto_post=?,updated_at=? ${moved ? ', active_from = ?' : ''} WHERE id=?`, [...v, this.at(), ...(moved ? [today] : []), id]);
        return id;
      }
      const nid = this.db.uuid();
      await this.db.run('INSERT INTO recurring_rules (name,kind,amount_minor,account_id,category_id,frequency,interval,anchor_date,end_date,auto_post,active_from,id,user_id,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)', [...v, input.anchor < today ? today : input.anchor, nid, this.userId, this.at(), this.at()]);
      return nid;
    });
  }
  stopRule = (id: string) => this.write(() => this.db.run('UPDATE recurring_rules SET archived_at = ?, updated_at = ? WHERE id = ?', [this.at(), this.at(), id]));

  /** Unhandled dates up to `until`, overdue ones included. */
  async due(until: Day): Promise<DueItem[]> {
    const rules = await this.rules();
    const handled = new Set((await this.db.all<{ k: string }>("SELECT rule_id || '|' || due_date k FROM recurring_occurrences")).map((r) => r.k));
    return rules.flatMap((rule) => {
      const s: Schedule = rule;
      return occurrencesBetween(s, rule.activeFrom, until).filter((d) => !handled.has(`${rule.id}|${d}`)).map((date) => ({ rule, date }));
    }).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.rule.name.localeCompare(b.rule.name)));
  }
  /** Records one date as an entry. The unique (rule, date) key makes a double tap harmless. */
  payOccurrence(ruleId: string, dueDate: Day, paidOn: Day, time: string): Promise<string | null> {
    return this.write(() => this.post(ruleId, dueDate, paidOn, time));
  }
  private async post(ruleId: string, dueDate: Day, paidOn: Day, time: string): Promise<string | null> {
    if (await this.db.get('SELECT 1 FROM recurring_occurrences WHERE rule_id = ? AND due_date = ?', [ruleId, dueDate])) return null;
    const r = (await this.rules()).find((x) => x.id === ruleId);
    need(r, 'name', 'This item no longer exists');
    const id = await this.putTx({ type: r!.kind === 'income' ? 'income' : 'expense', amount: r!.amount, accountId: r!.accountId, categoryId: r!.categoryId, note: r!.name, date: paidOn, time });
    await this.db.run('INSERT INTO recurring_occurrences VALUES (?,?,?,?,?,?)', [this.db.uuid(), ruleId, dueDate, 'posted', id, this.at()]);
    return id;
  }
  skipOccurrence = (ruleId: string, dueDate: Day) => this.write(() => this.db.run('INSERT OR IGNORE INTO recurring_occurrences VALUES (?,?,?,?,NULL,?)', [this.db.uuid(), ruleId, dueDate, 'skipped', this.at()]));
  /** Reopens a paid or skipped date and removes the entry it made. */
  reopenOccurrence(ruleId: string, dueDate: Day) {
    return this.write(async () => {
      await this.db.run('UPDATE transactions SET deleted_at = ? WHERE id = (SELECT transaction_id FROM recurring_occurrences WHERE rule_id = ? AND due_date = ?)', [this.at(), ruleId, dueDate]);
      await this.db.run('DELETE FROM recurring_occurrences WHERE rule_id = ? AND due_date = ?', [ruleId, dueDate]);
    });
  }
  /** Posts everything auto-pay items owe up to today, however long the app was closed. Safe to call repeatedly. */
  async postAutomatic(today: Day): Promise<number> {
    const items = (await this.due(today)).filter((d) => d.rule.autoPost);
    if (!items.length) return 0;
    return this.write(async () => { let n = 0; for (const i of items) if (await this.post(i.rule.id, i.date, i.date, '09:00')) n++; return n; });
  }
  async flowItems(until: Day): Promise<FlowItem[]> {
    const rates = await this.rates();
    return (await this.due(until)).map(({ rule: r, date }) => ({
      date, name: r.name, ruleId: r.id, accountId: r.accountId,
      amount: (r.kind === 'income' ? 1 : -1) * convert(r.amount, r.currency, this.base, r.currency === this.base ? '1' : rates[r.currency].rate),
    }));
  }
  /** Planned items already recorded today, from accounts that can pay a bill. The balance has them already. */
  async loggedToday(today: Day): Promise<FlowItem[]> {
    const rows = await this.db.all<{ name: string; ruleId: string; accountId: string; amount: number; type: string }>(
      `SELECT r.name, r.id ruleId, t.account_id accountId, t.base_minor amount, t.type FROM recurring_occurrences o JOIN transactions t ON t.id = o.transaction_id JOIN recurring_rules r ON r.id = o.rule_id JOIN accounts a ON a.id = t.account_id
       WHERE r.user_id = ? AND t.deleted_at IS NULL AND t.local_date = ? AND a.archived_at IS NULL AND a.type IN (${LIQUID.map(() => '?').join()}) ORDER BY t.occurred_at`, [this.userId, today, ...LIQUID]);
    return rows.map(({ type, amount, ...x }) => ({ ...x, date: today, amount: type === 'income' ? amount : -amount, logged: true }));
  }

  // ---- goals (earmarks; they do not move money between accounts) ----
  goals(): Promise<Goal[]> {
    return this.db.all<Goal>(`SELECT g.id, g.name, g.target_minor target, g.target_date targetDate, g.color, COALESCE((SELECT SUM(amount_minor) FROM goal_entries WHERE goal_id = g.id),0) saved
      FROM goals g WHERE g.user_id = ? AND g.archived_at IS NULL ORDER BY g.created_at`, [this.userId]);
  }
  goalEntries = (id: string) => this.db.all<{ id: string; amount: number; date: Day }>('SELECT id, amount_minor amount, local_date date FROM goal_entries WHERE goal_id = ? ORDER BY local_date DESC, created_at DESC', [id]);
  saveGoal(input: GoalInput, today: Day, id?: string): Promise<string> {
    const name = input.name.trim();
    need(name, 'name', 'Name what you are saving for');
    need(name.length <= 40, 'name', 'Keep it under 40 characters');
    this.checkRange(input.target, 'target');
    need(!input.targetDate || isDay(input.targetDate), 'targetDate', 'Pick a valid date');
    if (!id) need(!input.targetDate || input.targetDate > today, 'targetDate', 'Pick a date in the future');
    return this.write(async () => {
      const gid = id ?? this.db.uuid();
      if (id) await this.db.run('UPDATE goals SET name=?, target_minor=?, target_date=?, color=?, updated_at=? WHERE id=?', [name, input.target, input.targetDate, input.color, this.at(), id]);
      else await this.db.run('INSERT INTO goals (id,user_id,name,target_minor,target_date,color,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?)', [gid, this.userId, name, input.target, input.targetDate, input.color, this.at(), this.at()]);
      return gid;
    });
  }
  addToGoal(id: string, amount: number, date: Day) {
    need(amount !== 0, 'amount', 'Enter an amount');
    this.checkRange(Math.abs(amount), 'amount');
    return this.write(async () => {
      const g = (await this.goals()).find((x) => x.id === id);
      need(g, 'amount', 'This goal no longer exists');
      need(g!.saved + amount >= 0, 'amount', 'You cannot take out more than you saved');
      await this.db.run('INSERT INTO goal_entries VALUES (?,?,?,?,?)', [this.db.uuid(), id, amount, date, this.at()]);
    });
  }
  deleteGoal = (id: string) => this.write(() => this.db.run('UPDATE goals SET archived_at = ? WHERE id = ?', [this.at(), id]));

  // ---- debts ----
  /** A payment whose entry was deleted stops counting, so the two can never disagree. */
  debts(): Promise<Debt[]> {
    return this.db.all<Debt>(`SELECT d.id, d.direction, d.person, d.principal_minor principal, d.due_date dueDate, d.note, COALESCE((SELECT SUM(p.amount_minor) FROM debt_payments p LEFT JOIN transactions t ON t.id = p.transaction_id
      WHERE p.debt_id = d.id AND t.deleted_at IS NULL),0) paid FROM debts d WHERE d.user_id = ? AND d.archived_at IS NULL ORDER BY d.due_date IS NULL, d.due_date, d.created_at`, [this.userId]);
  }
  debtPayments = (id: string) => this.db.all<{ id: string; amount: number; date: Day; accountName: string | null }>(`SELECT p.id, p.amount_minor amount, p.local_date date, a.name accountName FROM debt_payments p
    LEFT JOIN transactions t ON t.id = p.transaction_id LEFT JOIN accounts a ON a.id = t.account_id WHERE p.debt_id = ? AND t.deleted_at IS NULL ORDER BY p.local_date DESC, p.created_at DESC`, [id]);
  saveDebt(input: DebtInput, id?: string): Promise<string> {
    const person = input.person.trim();
    need(person, 'person', 'Enter a name');
    need(person.length <= 40, 'person', 'Keep it under 40 characters');
    this.checkRange(input.principal, 'principal');
    need(!input.dueDate || isDay(input.dueDate), 'dueDate', 'Pick a valid date');
    return this.write(async () => {
      if (id) {
        const d = (await this.debts()).find((x) => x.id === id);
        need(d, 'person', 'This entry no longer exists');
        need(input.principal >= d!.paid, 'principal', 'This is less than what was already paid');
        need(input.direction === d!.direction || d!.paid === 0, 'direction', 'Direction is locked once there are payments');
        await this.db.run('UPDATE debts SET direction=?, person=?, principal_minor=?, due_date=?, note=?, updated_at=? WHERE id=?', [input.direction, person, input.principal, input.dueDate, input.note.trim(), this.at(), id]);
        return id;
      }
      const nid = this.db.uuid();
      await this.db.run('INSERT INTO debts (id,user_id,direction,person,principal_minor,due_date,note,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?)', [nid, this.userId, input.direction, person, input.principal, input.dueDate, input.note.trim(), this.at(), this.at()]);
      return nid;
    });
  }
  /** With an account, the payment also moves its balance. It never counts as spending or income. */
  payDebt(id: string, amount: number, date: Day, time: string, accountId: string | null) {
    this.checkRange(amount, 'amount');
    need(isDay(date), 'date', 'Pick a valid date');
    return this.write(async () => {
      const d = (await this.debts()).find((x) => x.id === id);
      need(d, 'amount', 'This entry no longer exists');
      need(d!.paid + amount <= d!.principal, 'amount', 'This is more than what is left');
      let txId: string | null = null;
      if (accountId) {
        const a = await this.db.get<{ currency: string }>('SELECT currency FROM accounts WHERE id = ? AND archived_at IS NULL', [accountId]);
        need(a, 'accountId', 'Choose an active account');
        need(a!.currency === this.base, 'accountId', `Use an account in ${this.base}`);
        const [h, m] = time.split(':').map(Number);
        const s = stamp(date, h, m);
        const owe = d!.direction === 'i_owe';
        txId = await this.insertTx([owe ? 'debt_out' : 'debt_in', accountId, null, null, amount, null, amount, '1', owe ? `Paid ${d!.person}` : `${d!.person} paid back`, s.occurredAt, s.localDate, s.tzOffsetMin]);
      }
      await this.db.run('INSERT INTO debt_payments VALUES (?,?,?,?,?,?)', [this.db.uuid(), id, amount, date, txId, this.at()]);
    });
  }
  deleteDebtPayment(id: string) {
    return this.write(async () => {
      await this.db.run('UPDATE transactions SET deleted_at = ? WHERE id = (SELECT transaction_id FROM debt_payments WHERE id = ?)', [this.at(), id]);
      await this.db.run('DELETE FROM debt_payments WHERE id = ?', [id]);
    });
  }
  /** Removes the record only. Money already moved stays in account history. */
  deleteDebt = (id: string) => this.write(() => this.db.run('UPDATE debts SET archived_at = ? WHERE id = ?', [this.at(), id]));

  // ---- plumbing ----
  private at = () => this.now().toISOString();
  private write<T>(work: () => Promise<T>): Promise<T> { return transaction(this.db, work); }
  private checkRange(v: number, field: string, allowZeroOrLess = false) {
    need(Number.isSafeInteger(v), field, 'Enter a valid amount');
    need(allowZeroOrLess || v > 0, field, 'Enter an amount above zero');
    need(Math.abs(v) <= MAX_MINOR, field, 'That amount is too large');
  }
}
