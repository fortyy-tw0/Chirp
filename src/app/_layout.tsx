import Ionicons from '@expo/vector-icons/Ionicons';
import { useFonts } from 'expo-font';
import { DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { matchPage, prepareOffline } from '../state/offline';
import { AppProvider, useApp } from '../state/app';
import { ART, Bird, SHUT } from '../ui/Bird';
import { LOGOS } from '../ui/logos';
import { files } from '../ui/fonts';
import { Button, T } from '../ui/kit';
import { Sidebar, useWide } from '../ui/Sidebar';
import { useTheme } from '../ui/theme';

void SplashScreen.preventAutoHideAsync();

export default function Root() {
  const [loaded, error] = useFonts({ ...files, ...Ionicons.font });
  if (!loaded && !error) return null;
  return <SafeAreaProvider><AppProvider><Gate /></AppProvider></SafeAreaProvider>;
}

function Gate() {
  const { status, failure, retry, locked, unlock } = useApp();
  const t = useTheme();
  const wide = useWide();
  useEffect(() => { if (status !== 'loading') { void SplashScreen.hideAsync(); prepareOffline([...Object.values(ART), ...Object.values(SHUT), ...Object.values(LOGOS)]).catch(() => {}); } }, [status]);
  useEffect(() => matchPage(t.bg), [t.bg]);
  useEffect(() => { if (locked && status === 'ready') void unlock(); }, [locked, status, unlock]);
  const full = { flex: 1, backgroundColor: t.hero, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 16 } as const;
  if (status === 'loading') return <View style={full}><Bird size={150} /></View>;
  if (status === 'failed') return <View style={full}><Bird size={150} pose="tired" /><T v="title" tone="onHero" center>Chirp could not open your data</T><T tone="onHero2" center>{failure?.message}</T><Button kind="soft" title="Try again" onPress={retry} /></View>;
  const ready = status === 'ready';
  const side = ready && wide;
  // Unmounting the screens keeps open sheets from showing above the lock.
  if (locked && ready) return <View style={full}><Bird size={150} /><T v="title" tone="onHero">Chirp is locked</T><Button kind="soft" icon="lock-open" title="Unlock" onPress={unlock} /></View>;
  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <StatusBar style={t.scheme === 'dark' ? 'light' : 'dark'} />
      {/* The navigator paints its own background behind every page, so it must match the theme. */}
      <ThemeProvider value={{ ...DefaultTheme, dark: t.scheme === 'dark', colors: { ...DefaultTheme.colors, background: t.bg, card: t.bg } }}>
      <View style={{ flex: 1, flexDirection: 'row', justifyContent: 'center' }}>
        {side && <Sidebar />}
        <View style={{ flex: 1, maxWidth: side ? 1000 : undefined }}>
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: t.bg } }}>
            <Stack.Protected guard={!ready}><Stack.Screen name="onboarding" /></Stack.Protected>
            <Stack.Protected guard={ready}>
              <Stack.Screen name="(tabs)" />
              {['entry', 'quick', 'account-edit', 'budget-edit', 'planned-edit'].map((n) => <Stack.Screen key={n} name={n} options={{ presentation: 'modal' }} />)}
              {['account', 'budgets', 'planned', 'goals', 'debts', 'reports', 'categories', 'settings', 'forecast', 'mascot'].map((n) => <Stack.Screen key={n} name={n} />)}
            </Stack.Protected>
          </Stack>
        </View>
      </View>
      </ThemeProvider>
    </View>
  );
}
