import * as LocalAuthentication from 'expo-local-authentication';
import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, AppState, Platform, useColorScheme, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { currency } from '../core/money';
import { type Day, localDay } from '../core/dates';
import { exportBackup } from '../db/backup';
import { renameOldSample } from '../db/sample';
import type { Db } from '../db/driver';
import { Repo, ValidationError } from '../db/repo';
import { T, Tap } from '../ui/kit';
import { radius, ThemeContext, themes } from '../ui/theme';
import { openDb } from './database';
import { canAutoBackup, saveAutoBackup } from './files';

type Toast = { message: string; undo?: () => Promise<unknown>; error?: boolean };
type App = {
  status: 'loading' | 'failed' | 'onboarding' | 'ready'; failure?: Error; retry: () => void;
  db: Db | null; repo: Repo; prefs: Record<string, string>; version: number; today: Day;
  /** Runs a write, then refreshes every mounted query. */
  mutate: <R>(work: () => Promise<R>) => Promise<R>;
  setPref: (key: string, value: string) => Promise<void>;
  reload: () => Promise<void>;
  toast: (t: Toast) => void;
  locked: boolean; unlock: () => Promise<void>;
};
const Ctx = createContext<App>(null as unknown as App);
export const useApp = () => useContext(Ctx);

export function AppProvider({ children }: { children: ReactNode }) {
  const system = useColorScheme();
  const [db, setDb] = useState<Db | null>(null);
  const [repo, setRepo] = useState<Repo | null>(null);
  const [prefs, setPrefs] = useState<Record<string, string>>({});
  const [status, setStatus] = useState<App['status']>('loading');
  const [failure, setFailure] = useState<Error>();
  const [version, setVersion] = useState(0);
  const [today, setToday] = useState(localDay());
  const [toast, setToast] = useState<(Toast & { id: number }) | null>(null);
  const [locked, setLocked] = useState(false);
  const bump = useCallback(() => setVersion((v) => v + 1), []);
  const notify = useCallback((t: Toast) => setToast({ ...t, id: Date.now() }), []);

  /** Work due once per opening: roll budgets over, post automatic items, keep a daily copy. */
  const daily = useCallback(async (d: Db, r: Repo) => {
    const day = localDay();
    setToday(day);
    await r.ensureBudgetPeriods(day);
    const n = await r.postAutomatic(day);
    if (n) notify({ message: `Added ${n} automatic ${n === 1 ? 'entry' : 'entries'}` });
    if (canAutoBackup && (await r.prefs()).lastBackup !== day) {
      try { await saveAutoBackup(day, await exportBackup(d)); await r.setPref('lastBackup', day); }
      catch { notify({ message: 'Today’s automatic backup did not save', error: true }); }
    }
    bump();
  }, [bump, notify]);

  const start = useCallback(async (existing?: Db) => {
    try {
      const d = existing ?? (await openDb());
      setDb(d);
      const r = await Repo.open(d);
      setRepo(r);
      const p = r ? await r.prefs() : {};
      setPrefs(p);
      if (r && p.sample === '1') await renameOldSample(r);
      if (r) await daily(d, r);
      if (!existing) setLocked(p.lock === '1');
      setStatus(r && p.onboarded === '1' ? 'ready' : 'onboarding');
      bump();
    } catch (e) { setFailure(e as Error); setStatus('failed'); }
  }, [bump, daily]);
  useEffect(() => { void start(); }, [start]);

  const live = useRef({ db, repo, prefs });
  live.current = { db, repo, prefs };
  const authenticating = useRef(false);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      const { db: d, repo: r, prefs: p } = live.current;
      if (s === 'background' && p.lock === '1' && !authenticating.current) setLocked(true);
      if (s === 'active' && d && r) daily(d, r).catch((e: Error) => notify({ message: e.message, error: true }));
    });
    // Catches midnight while the app stays open.
    const tick = setInterval(() => {
      const { db: d, repo: r } = live.current;
      setToday((t) => { const now = localDay(); if (now !== t && d && r) daily(d, r).catch(() => {}); return now; });
    }, 30_000);
    return () => { sub.remove(); clearInterval(tick); };
  }, [daily, notify]);

  const theme = prefs.theme === 'dark' || prefs.theme === 'light' ? themes[prefs.theme] : themes[system === 'dark' ? 'dark' : 'light'];
  const value = useMemo<App>(() => ({
    status, failure, retry: () => { setStatus('loading'); void start(); }, db, repo: repo as Repo, prefs, version, today, locked, toast: notify,
    mutate: async (work) => { const out = await work(); bump(); return out; },
    setPref: async (k, v) => { await repo!.setPref(k, v); setPrefs((p) => ({ ...p, [k]: v })); },
    reload: () => start(db!),
    unlock: async () => {
      authenticating.current = true;
      try { if (await authenticate('Unlock Chirp')) setLocked(false); } finally { authenticating.current = false; }
    },
  }), [status, failure, db, repo, prefs, version, today, locked, notify, bump, start]);

  return (
    <ThemeContext.Provider value={theme}>
      <Ctx.Provider value={value}>
        {children}
        {toast && <ToastView key={toast.id} toast={toast} onDone={() => setToast((t) => (t?.id === toast.id ? null : t))} onRefresh={bump} onError={(m) => notify({ message: m, error: true })} />}
      </Ctx.Provider>
    </ThemeContext.Provider>
  );
}

/** Uses the phone's own biometrics, with its passcode as the fallback. Chirp never sees either. */
export async function authenticate(reason: string): Promise<boolean> {
  return (await LocalAuthentication.authenticateAsync({ promptMessage: reason })).success;
}
export async function canLock(): Promise<boolean> {
  return Platform.OS !== 'web' && (await LocalAuthentication.getEnrolledLevelAsync()) !== LocalAuthentication.SecurityLevel.NONE;
}

function ToastView({ toast, onDone, onRefresh, onError }: { toast: Toast; onDone: () => void; onRefresh: () => void; onError: (m: string) => void }) {
  const insets = useSafeAreaInsets();
  const a = useRef(new Animated.Value(0)).current;
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    Animated.spring(a, { toValue: 1, useNativeDriver: Platform.OS !== 'web', bounciness: 6 }).start();
    const id = setTimeout(() => done.current(), toast.undo ? 7000 : 4000);
    return () => clearTimeout(id);
  }, [a, toast.undo]);
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', left: 16, right: 16, bottom: insets.bottom + 96, alignItems: 'center' }}>
      <Animated.View accessibilityLiveRegion="polite" style={{ opacity: a, transform: [{ translateY: a.interpolate({ inputRange: [0, 1], outputRange: [20, 0] }) }], backgroundColor: toast.error ? '#8E2328' : '#2B2B2B', borderRadius: radius.md, paddingLeft: 16, paddingRight: 6, minHeight: 50, flexDirection: 'row', alignItems: 'center', maxWidth: 480 }}>
        <T style={{ color: '#FFFFFF', flexShrink: 1, paddingVertical: 12 }}>{toast.message}</T>
        {toast.undo ? <Tap label="Undo" onPress={() => { onDone(); toast.undo!().then(onRefresh, (e: Error) => onError(e.message)); }} style={{ padding: 12 }}><T v="label" style={{ color: '#F5B83D' }}>Undo</T></Tap> : <View style={{ width: 10 }} />}
      </Animated.View>
    </View>
  );
}

/** Loads data and reloads after every write. Old data stays on screen meanwhile, so nothing flickers. */
export function useQuery<D>(load: (repo: Repo) => Promise<D>, deps: unknown[] = []): { data?: D; error?: Error; reload: () => void } {
  const { repo, version, today } = useApp();
  const [state, set] = useState<{ data?: D; error?: Error }>({});
  const [n, setN] = useState(0);
  useEffect(() => {
    let live = true;
    if (!repo) return;
    load(repo).then((data) => live && set({ data }), (error: Error) => live && set((s) => ({ ...s, error })));
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [repo, version, today, n, ...deps]);
  return { ...state, reload: () => { set({}); setN((x) => x + 1); } };
}

/** Field errors, a busy flag and one submit path shared by every form. */
export function useSubmit() {
  const { mutate, toast } = useApp();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const submit = async <R,>(work: () => Promise<R>, then?: (r: R) => void) => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setErrors({});
    try { const r = await mutate(work); then?.(r); }
    catch (e) {
      if (e instanceof ValidationError) setErrors({ [e.field]: e.message });
      else toast({ message: (e as Error).message || 'Something went wrong. Nothing was saved.', error: true });
    } finally { lock.current = false; setBusy(false); }
  };
  return { errors, setErrors, busy, submit };
}
export const symbolOf = (code: string) => currency(code).symbol;
/** Reads a typed amount and turns a parse problem into a field error. */
export function readAmount(parse: () => number, field: string): number {
  try { return parse(); } catch (e) { throw new ValidationError(field, (e as Error).message); }
}
