import type { ReactNode } from 'react';
import { router, Tabs, useIsFocused } from 'expo-router';
import { Platform, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Glass } from '../../ui/Glass';
import { Icon, T, Tap } from '../../ui/kit';
import { Marker, Page, Pop } from '../../ui/motion';
import { useWide } from '../../ui/Sidebar';
import { radius, useTheme } from '../../ui/theme';

const TABS = { index: ['Home', 'home'], accounts: ['Accounts', 'wallet'], plan: ['Plan', 'calendar'], activity: ['Activity', 'time'] } as const;

/** In a browser, a tab you left stays on the page underneath. This keeps it out of reach of the Tab key and screen readers. */
function OnlyWhenShown({ children }: { children: ReactNode }) {
  const shown = useIsFocused();
  return <View style={{ flex: 1, display: shown || Platform.OS !== 'web' ? 'flex' : 'none' }}><Page shown={shown}>{children}</Page></View>;
}
export default function TabsLayout() {
  const t = useTheme();
  const wide = useWide();
  return (
    <Tabs screenLayout={({ children }) => <OnlyWhenShown>{children}</OnlyWhenShown>} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: t.bg }, animation: Platform.OS === 'web' ? 'none' : 'fade' }} tabBar={(p) => wide ? null : <Bar routes={p.state.routes.map((r) => r.name)} index={p.state.index} go={(n) => router.navigate(n === 'index' ? '/' : `/${n}`)} />}>
      {Object.keys(TABS).map((n) => <Tabs.Screen key={n} name={n} />)}
    </Tabs>
  );
}

function Bar({ routes, index, go }: { routes: string[]; index: number; go: (n: string) => void }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  // Darker than the usual primary in the light theme, because a card's color can be behind it.
  const chosen = t.scheme === 'dark' ? t.primary : '#5A3C00';
  const item = { flex: 1, height: 54, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', gap: 2 } as const;
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, bottom: Math.max(insets.bottom, 12), alignItems: 'center', paddingHorizontal: 16 }}>
      <View style={{ flexDirection: 'row', width: '100%', maxWidth: 480, padding: 5 }}>
        <Glass radius={32} />
        <View accessibilityRole="tablist" style={{ flex: 4, flexDirection: 'row' }}>
          <Marker index={index} count={routes.length} color={t.scheme === 'dark' ? 'rgba(255,255,255,0.11)' : 'rgba(255,214,102,0.5)'} radius={radius.pill} height={54} />
          {routes.map((r, i) => {
            const [label, icon] = TABS[r as keyof typeof TABS] ?? [r, 'ellipse'];
            const on = i === index;
            return (
              <Tap key={r} role="tab" selected={on} label={label} onPress={() => go(r)} style={item}>
                <Pop on={on}><Icon name={on ? icon : `${icon}-outline`} size={22} color={on ? chosen : t.ink} /></Pop>
                <T v="tiny" lines={1} style={on && { color: chosen }}>{label}</T>
              </Tap>
            );
          })}
        </View>
        <Tap testID="add-entry" label="Add entry" hint="Hold for quick entry by text" onPress={() => router.push('/entry')} onLongPress={() => router.push('/quick')} style={item}>
          <View style={{ width: 40, height: 24, borderRadius: 12, backgroundColor: t.accent, alignItems: 'center', justifyContent: 'center' }}><Icon name="add" size={20} color={t.onAccent} /></View>
          <T v="tiny">Add</T>
        </Tap>
      </View>
    </View>
  );
}
