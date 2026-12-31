import { router, usePathname } from 'expo-router';
import { useEffect, useRef } from 'react';
import { Image, Platform, ScrollView, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '../state/app';
import { Icon, T, Tap } from './kit';
import { font, radius, useTheme } from './theme';

/** Wide enough for the sidebar and a page in columns. Phones and upright tablets keep the bottom bar. */
export const useWide = () => useWindowDimensions().width >= 1024;

type Item = { label: string; icon: string; to: string; keycap: string };
const PAGES: Item[] = [
  { label: 'Home', icon: 'home', to: '/', keycap: 'q' }, { label: 'Accounts', icon: 'wallet', to: '/accounts', keycap: 'w' },
  { label: 'Plan', icon: 'calendar', to: '/plan', keycap: 'e' }, { label: 'Activity', icon: 'time', to: '/activity', keycap: 'r' },
];
const ACTIONS: Item[] = [
  { label: 'Quick entry', icon: 'chatbubble-ellipses', to: '/quick', keycap: 't' }, { label: 'Transfer', icon: 'swap-horizontal', to: '/entry?type=transfer', keycap: 'y' },
  { label: 'Income', icon: 'arrow-down-circle', to: '/entry?type=income', keycap: 'u' }, { label: 'Expense', icon: 'arrow-up-circle', to: '/entry?type=expense', keycap: 'i' },
];
/** The page a deeper page belongs to, so the sidebar always shows where you are. */
const INSIDE: Record<string, string> = { '/account': '/accounts', '/budgets': '/plan', '/planned': '/plan', '/goals': '/plan', '/debts': '/plan', '/reports': '/plan', '/forecast': '/plan', '/categories': '/plan' };
/** Pages with something typed into them. One stray key must not throw that away. */
const FORMS = ['/entry', '/quick', '/account-edit', '/budget-edit', '/planned-edit'];

/** The page keeps scrolling with the pointer over the sidebar or the empty margins, as on any website. */
function onWheel(e: WheelEvent) {
  if (e.ctrlKey || e.defaultPrevented || document.querySelector('[aria-modal="true"]')) return;
  for (let el = e.target as Element | null; el; el = el.parentElement) if (el.scrollHeight > el.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(el).overflowY)) return;
  const page = [...document.querySelectorAll<HTMLElement>('[data-testid="page-scroll"]')].filter((x) => x.offsetParent).pop();
  page?.scrollBy({ top: e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? page.clientHeight : 1) });
}

export function Sidebar() {
  const t = useTheme();
  const path = usePathname();
  const insets = useSafeAreaInsets();
  const { prefs, setPref } = useApp();
  const hidden = prefs.hide === '1';
  const at = INSIDE[path] ?? path;
  const main = PAGES.some((p) => p.to === path);
  const page = (to: string) => (main ? router.navigate(to as '/') : router.dismissTo(to as '/'));
  const open = (to: string) => { if (to !== path) (main ? router.push : router.replace)(to as '/'); };
  const hide = () => void setPref('hide', hidden ? '0' : '1');

  const live = useRef<(key: string) => boolean>(() => false);
  live.current = (key) => {
    if (FORMS.includes(path)) return false;
    const p = PAGES.find((x) => x.keycap === key), a = ACTIONS.find((x) => x.keycap === key);
    if (p) page(p.to); else if (a) open(a.to); else if (key === 'o') hide(); else if (key === 'p') open('/settings'); else return false;
    return true;
  };
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const on = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || e.isComposing || el?.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el?.tagName ?? '') || document.querySelector('[aria-modal="true"]')) return;
      if (live.current(e.key.toLowerCase())) e.preventDefault();
    };
    window.addEventListener('keydown', on);
    window.addEventListener('wheel', onWheel, { passive: true });
    return () => { window.removeEventListener('keydown', on); window.removeEventListener('wheel', onWheel); };
  }, []);

  const cap = (k: string) => Platform.OS === 'web' && <View aria-hidden style={{ width: 20, height: 20, borderRadius: 6, backgroundColor: t.sunken, alignItems: 'center', justifyContent: 'center' }}><T v="tiny" tone="ink3">{k}</T></View>;
  const row = (label: string, icon: string, keycap: string, onPress: () => void, on = false, tab = false) => (
    <Tap key={label} role={tab ? 'tab' : 'button'} selected={tab ? on : undefined} label={label} onPress={onPress} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, height: tab ? 48 : 42, paddingHorizontal: 14, borderRadius: radius.md, backgroundColor: on ? t.primarySoft : 'transparent' }}>
      <Icon name={on ? icon : `${icon}-outline`} size={tab ? 21 : 19} color={on ? t.primary : t.ink2} />
      <T v={tab ? 'body' : 'label'} tone={on ? 'primary' : 'ink'} style={[{ flex: 1 }, tab && font.bold]}>{label}</T>
      {cap(keycap)}
    </Tap>
  );
  const head = (s: string) => <T v="small" tone="ink3" style={{ paddingHorizontal: 14, paddingBottom: 6 }}>{s}</T>;
  return (
    <View testID="sidebar" style={{ width: 232, paddingTop: insets.top + 40, paddingBottom: insets.bottom + 16 }}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1, gap: 22, paddingHorizontal: 8 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 8 }}>
          <Image source={require('../../assets/icon.png')} accessible={false} style={{ width: 44, height: 44, borderRadius: 12 }} />
          <View><T v="title">Chirp</T><T v="small" tone="ink3">Budget tracker</T></View>
        </View>
        <View>{head('Workspace')}<View accessibilityRole="tablist" style={{ gap: 4 }}>{PAGES.map((p) => row(p.label, p.icon, p.keycap, () => page(p.to), at === p.to, true))}</View></View>
        <View>{head('Quick actions')}<View style={{ gap: 2 }}>{ACTIONS.map((a) => row(a.label, a.icon, a.keycap, () => open(a.to)))}</View></View>
        <View style={{ flex: 1 }} />
        <View style={{ gap: 2, borderTopWidth: 1, borderTopColor: t.line, paddingTop: 12 }}>
          {row(hidden ? 'Show amounts' : 'Hide amounts', hidden ? 'eye-off' : 'eye', 'o', hide)}
          {row('Settings', 'settings', 'p', () => open('/settings'), path === '/settings' || path === '/mascot')}
        </View>
      </ScrollView>
    </View>
  );
}
