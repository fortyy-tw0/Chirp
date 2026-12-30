import type { ReactNode } from 'react';
import { router, Tabs, useIsFocused } from 'expo-router';
import { Platform, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, T, Tap } from '../../ui/kit';
import { radius, useTheme } from '../../ui/theme';

const TABS = { index: ['Home', 'home'], accounts: ['Accounts', 'wallet'], plan: ['Plan', 'calendar'], activity: ['Activity', 'time'] } as const;

/** In a browser, a tab you left stays on the page underneath. This keeps it out of reach of the Tab key and screen readers. */
function OnlyWhenShown({ children }: { children: ReactNode }) {
  const shown = useIsFocused();
  return <View style={{ flex: 1, display: shown || Platform.OS !== 'web' ? 'flex' : 'none' }}>{children}</View>;
}
export default function TabsLayout() {
  return (
    <Tabs screenLayout={({ children }) => <OnlyWhenShown>{children}</OnlyWhenShown>} screenOptions={{ headerShown: false, animation: Platform.OS === 'web' ? 'none' : 'fade' }} tabBar={(p) => <Bar routes={p.state.routes.map((r) => r.name)} index={p.state.index} go={(n) => router.navigate(n === 'index' ? '/' : `/${n}`)} />}>
      {Object.keys(TABS).map((n) => <Tabs.Screen key={n} name={n} />)}
    </Tabs>
  );
}

function Bar({ routes, index, go }: { routes: string[]; index: number; go: (n: string) => void }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const lift = { shadowColor: '#0A2A2E', shadowOpacity: 0.14, shadowRadius: 18, shadowOffset: { width: 0, height: 6 }, elevation: 8 } as const;
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, bottom: Math.max(insets.bottom, 12), alignItems: 'center' }}>
      <View style={{ flexDirection: 'row', gap: 10, paddingHorizontal: 16, width: '100%', maxWidth: 480 }}>
        <View accessibilityRole="tablist" style={[{ flex: 1, flexDirection: 'row', backgroundColor: t.surface, borderRadius: radius.pill, padding: 5 }, lift]}>
          {routes.map((r, i) => {
            const [label, icon] = TABS[r as keyof typeof TABS] ?? [r, 'ellipse'];
            const on = i === index;
            return (
              <Tap key={r} role="tab" selected={on} label={label} onPress={() => go(r)} style={{ flex: 1, height: 52, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', gap: 2, backgroundColor: on ? t.primarySoft : 'transparent' }}>
                <Icon name={on ? icon : `${icon}-outline`} size={21} color={on ? t.primary : t.ink2} />
                <T v="tiny" tone={on ? 'primary' : 'ink2'} lines={1}>{label}</T>
              </Tap>
            );
          })}
        </View>
        <Tap testID="add-entry" label="Add entry" hint="Hold for quick entry by text" onPress={() => router.push('/entry')} onLongPress={() => router.push('/quick')} style={[{ width: 62, height: 62, borderRadius: 31, backgroundColor: t.accent, alignItems: 'center', justifyContent: 'center' }, lift]}>
          <Icon name="add" size={30} color={t.onAccent} />
        </Tap>
      </View>
    </View>
  );
}
