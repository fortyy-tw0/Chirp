import * as Crypto from 'expo-crypto';
import { openDatabaseAsync } from 'expo-sqlite';
import type { Db } from '../db/driver';
import { migrate } from '../db/schema';

export async function openDb(): Promise<Db> {
  const d = await openDatabaseAsync('chirp.db');
  const db: Db = {
    exec: (sql) => d.execAsync(sql),
    run: async (sql, p = []) => ({ changes: (await d.runAsync(sql, p)).changes }),
    all: (sql, p = []) => d.getAllAsync(sql, p),
    get: (sql, p = []) => d.getFirstAsync(sql, p),
    uuid: () => Crypto.randomUUID(),
  };
  await migrate(db);
  return db;
}
