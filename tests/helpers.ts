import { DatabaseSync } from 'node:sqlite';
import { randomUUID } from 'node:crypto';
import type { Db } from '../src/db/driver';
import { migrate } from '../src/db/schema';
import { Repo } from '../src/db/repo';
import type { TxInput } from '../src/db/types';

export function nodeDb(path = ':memory:'): Db & { close(): void } {
  const d = new DatabaseSync(path);
  return {
    exec: async (sql) => { d.exec(sql); },
    run: async (sql, p = []) => ({ changes: Number(d.prepare(sql).run(...p).changes) }),
    all: async <T>(sql: string, p: (string | number | null)[] = []) => d.prepare(sql).all(...p).map((r) => ({ ...r })) as T[],
    get: async <T>(sql: string, p: (string | number | null)[] = []) => { const r = d.prepare(sql).get(...p); return (r ? { ...r } : null) as T | null; },
    uuid: () => randomUUID(),
    close: () => d.close(),
  };
}
export const TODAY = '2026-06-15';
export async function setup(base = 'PHP', path?: string) {
  const db = nodeDb(path);
  await migrate(db);
  const clock = { now: new Date(2026, 5, 15, 12) };
  const repo = await Repo.createUser(db, 'Sam', base, () => clock.now);
  const cash = await repo.saveAccount({ name: 'Cash', type: 'cash', currency: base, opening: 100000, color: 0 });
  const bank = await repo.saveAccount({ name: 'Bank', type: 'bank', currency: base, opening: 500000, color: 1 });
  const cats = Object.fromEntries((await repo.categories()).map((c) => [c.name, c.id]));
  const tx = (o: Partial<TxInput> = {}): TxInput => ({ type: 'expense', amount: 10000, accountId: cash, categoryId: o.type && o.type !== 'expense' ? null : cats.Food, note: '', date: TODAY, time: '12:00', ...o });
  const balance = async (id: string) => (await repo.accounts()).find((a) => a.id === id)!.balance;
  const setToday = (day: string) => { const [y, m, d] = day.split('-').map(Number); clock.now = new Date(y, m - 1, d, 12); };
  return { db, repo, cash, bank, cats, tx, balance, setToday };
}
