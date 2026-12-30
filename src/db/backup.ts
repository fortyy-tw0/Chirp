import { currency, toDecimal } from '../core/money';
import { type Db, type Param, transaction } from './driver';
import { MIGRATIONS } from './schema';
import type { Tx } from './types';

/** Parents before children, so a restore satisfies foreign keys. */
export const TABLES = ['users', 'preferences', 'exchange_rates', 'accounts', 'categories', 'recurring_rules', 'transactions', 'recurring_occurrences', 'budgets', 'budget_periods', 'goals', 'goal_entries', 'debts', 'debt_payments'] as const;
type Row = Record<string, Param>;
export type Backup = { app: 'chirp'; schema: number; exportedAt: string; tables: Record<(typeof TABLES)[number], Row[]> };

export async function exportBackup(db: Db, now = new Date()): Promise<string> {
  const tables = {} as Backup['tables'];
  // One transaction gives every table the same moment in time.
  await transaction(db, async () => { for (const t of TABLES) tables[t] = await db.all<Row>(`SELECT * FROM ${t}`); });
  return JSON.stringify({ app: 'chirp', schema: MIGRATIONS.length, exportedAt: now.toISOString(), tables } satisfies Backup);
}

export function readBackup(text: string): Backup {
  let b: Backup;
  try { b = JSON.parse(text); } catch { throw new Error('This file is not a Chirp backup.'); }
  if (b?.app !== 'chirp' || typeof b.tables !== 'object' || !b.tables) throw new Error('This file is not a Chirp backup.');
  if (!Number.isInteger(b.schema) || b.schema < 1 || b.schema > MIGRATIONS.length) throw new Error('This backup needs a newer version of Chirp.');
  for (const t of TABLES) if (!Array.isArray(b.tables[t])) throw new Error('This backup is incomplete.');
  if (b.tables.users.length !== 1) throw new Error('This backup is incomplete.');
  return b;
}

/** Replaces everything on the device. Any problem rolls back, leaving current data as it was. */
export async function restoreBackup(db: Db, text: string): Promise<void> {
  const b = readBackup(text);
  await transaction(db, async () => {
    await db.exec('PRAGMA defer_foreign_keys = ON');
    for (const t of [...TABLES].reverse()) await db.exec(`DELETE FROM ${t}`);
    for (const t of TABLES) {
      const cols = (await db.all<{ name: string }>(`SELECT name FROM pragma_table_info('${t}')`)).map((c) => c.name);
      const sql = `INSERT INTO ${t} (${cols.join(',')}) VALUES (${cols.map(() => '?').join(',')})`;
      for (const row of b.tables[t]) await db.run(sql, cols.map((c) => row[c] ?? null));
    }
    for (const u of b.tables.users) currency(String(u.base_currency));
    for (const a of b.tables.accounts) currency(String(a.currency));
    const broken = await db.get('SELECT * FROM pragma_foreign_key_check LIMIT 1');
    if (broken) throw new Error('This backup is damaged. Nothing was changed.');
  });
}

export async function eraseAll(db: Db): Promise<void> {
  await transaction(db, async () => {
    await db.exec('PRAGMA defer_foreign_keys = ON');
    for (const t of [...TABLES].reverse()) await db.exec(`DELETE FROM ${t}`);
  });
}

/** Quotes a cell, and stops spreadsheets from running text that looks like a formula. */
export function csvCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}
export function toCsv(txs: Tx[], base: string): string {
  const head = ['Date', 'Recorded at (UTC)', 'Type', 'Amount', 'Currency', `Amount in ${base}`, 'Rate used', 'Account', 'To account', 'Amount received', 'Received currency', 'Category', 'Note'];
  const rows = txs.map((t) => [
    t.localDate, t.occurredAt, t.type, toDecimal(t.amount, currency(t.currency).exponent), t.currency, toDecimal(t.base, currency(base).exponent), t.fxRate, csvCell(t.accountName),
    csvCell(t.toAccountName ?? ''), t.toAmount == null ? '' : toDecimal(t.toAmount, currency(t.toCurrency!).exponent), t.toCurrency ?? '', csvCell(t.categoryName ?? ''), csvCell(t.note),
  ]);
  return '\uFEFF' + [head, ...rows].map((r) => r.join(',')).join('\r\n') + '\r\n';
}
