export type Param = string | number | null;
/** The small surface the repository needs. The app backs it with expo-sqlite, tests with node:sqlite. */
export interface Db {
  exec(sql: string): Promise<void>;
  run(sql: string, params?: Param[]): Promise<{ changes: number }>;
  all<T>(sql: string, params?: Param[]): Promise<T[]>;
  get<T>(sql: string, params?: Param[]): Promise<T | null>;
  uuid(): string;
}

const queues = new WeakMap<Db, Promise<unknown>>();
/**
 * Runs `work` in a transaction. Calls are queued because every caller shares one connection,
 * so two saves can never interleave. Do not nest: pass the work down instead.
 */
export function transaction<T>(db: Db, work: () => Promise<T>): Promise<T> {
  const prev = queues.get(db) ?? Promise.resolve();
  const next = prev.catch(() => {}).then(async () => {
    await db.exec('BEGIN IMMEDIATE');
    try {
      const out = await work();
      await db.exec('COMMIT');
      return out;
    } catch (e) {
      await db.exec('ROLLBACK').catch(() => {});
      throw e;
    }
  });
  queues.set(db, next);
  return next;
}
