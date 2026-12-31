import { useIsFocused } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { type Insight, nextSaid, readSaid, textOf, writeSaid } from '../core/insights';
import { useApp } from './app';

/** What to say now. Each visit to the page, and each return to the app, brings the next insight. `pref` keeps the place between visits. */
export function useInsight(list: Insight[], pref: string) {
  const { repo, prefs } = useApp();
  const shown = useIsFocused();
  const [said, setSaid] = useState(() => nextSaid(list, readSaid(prefs[pref])));
  const live = useRef({ list, shown });
  live.current = { list, shown };
  const away = useRef(false);
  useEffect(() => {
    if (!shown) { away.current = true; return; }
    const back = () => { if (away.current && live.current.shown) { away.current = false; setSaid((s) => nextSaid(live.current.list, s)); } };
    back();
    const sub = AppState.addEventListener('change', (s) => { if (s === 'background') away.current = true; else if (s === 'active') back(); });
    return () => sub.remove();
  }, [shown]);
  const key = writeSaid(said);
  // Only a memory of where the list got to, so a failed save is harmless.
  useEffect(() => { repo.setPref(pref, key).catch(() => {}); }, [repo, pref, key]);
  return textOf(list, said);
}
