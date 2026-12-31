import * as Crypto from 'expo-crypto';
import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';
import type { Db } from '../db/driver';
import { migrate } from '../db/schema';

/**
 * A browser lets one tab at a time have the records open. So a tab gives them up when it goes to the background,
 * or when another tab asks, and takes them back with its next read or write.
 */
const GIVE_UP_AFTER = 5000;

// expo-sqlite keeps the files open in its worker even after the database is closed, and offers no way to let go of them.
// The worker itself does understand a request to, so this remembers the worker to send it one.
let worker: Worker | null = null;
if (typeof Worker === 'function') {
  const Plain = Worker;
  globalThis.Worker = class extends Plain { constructor(url: string | URL, options?: WorkerOptions) { super(url, options); worker = this; } };
}
const letGo = () => new Promise<void>((done) => {
  const w = worker;
  if (!w) return done();
  const heard = (e: MessageEvent) => { if (e.data?.type === 'workerShutdown') { w.removeEventListener('message', heard); done(); } };
  w.addEventListener('message', heard);
  w.postMessage({ type: 'shutdown' });
});

const others = typeof BroadcastChannel === 'function' ? new BroadcastChannel('chirp-records') : null;
let open: Promise<SQLiteDatabase> | null = null;
let closing: Promise<void> | null = null;
let busy = 0;
let writing = false;
let wanted = false;

async function connect(): Promise<SQLiteDatabase> {
  const until = Date.now() + GIVE_UP_AFTER;
  for (;;) {
    try {
      const d = await openDatabaseAsync('chirp.db');
      await d.execAsync('PRAGMA foreign_keys = ON');
      return d;
    } catch (e) {
      if (Date.now() > until) throw new Error(`Chirp may still be open in another tab or window. Close it there, then tap Try again. (${(e as Error).message})`);
      others?.postMessage('please let go');
      await new Promise((r) => setTimeout(r, 150));
    }
  }
}
/** Closes the records once nothing is using them. Never in the middle of a save. */
function settle() {
  if (!open || closing || busy || writing || !(wanted || document.hidden)) return;
  const was = open;
  open = null; wanted = false;
  closing = was.then((d) => d.closeAsync()).then(letGo).catch(() => {}).finally(() => { closing = null; });
}
async function use<R>(work: (d: SQLiteDatabase) => Promise<R>): Promise<R> {
  busy += 1;
  try {
    while (closing) await closing;
    open ??= connect().catch((e) => { open = null; throw e; });
    return await work(await open);
  } finally {
    busy -= 1;
    // A moment's wait, so a page that asks for several things in a row does not reopen each time.
    setTimeout(settle, wanted ? 0 : 50);
  }
}
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', settle);
  if (others) others.onmessage = () => { if (open) { wanted = true; settle(); } };
}

export async function openDb(): Promise<Db> {
  const db: Db = {
    exec: async (sql) => {
      if (sql.startsWith('BEGIN')) writing = true;
      try {
        await use((d) => d.execAsync(sql));
        if (sql === 'COMMIT') writing = false;
      } catch (e) {
        if (sql.startsWith('BEGIN')) writing = false;
        throw e;
      } finally {
        if (sql === 'ROLLBACK') writing = false;
      }
    },
    run: async (sql, p = []) => ({ changes: (await use((d) => d.runAsync(sql, p))).changes }),
    all: (sql, p = []) => use((d) => d.getAllAsync(sql, p)),
    get: (sql, p = []) => use((d) => d.getFirstAsync(sql, p)),
    uuid: () => Crypto.randomUUID(),
  };
  await migrate(db);
  return db;
}
