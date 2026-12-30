import Ionicons from '@expo/vector-icons/Ionicons';
import { Nunito_500Medium } from '@expo-google-fonts/nunito/500Medium';
import { Nunito_600SemiBold } from '@expo-google-fonts/nunito/600SemiBold';
import { Nunito_700Bold } from '@expo-google-fonts/nunito/700Bold';
import { Nunito_800ExtraBold } from '@expo-google-fonts/nunito/800ExtraBold';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { prepareOffline } from '../state/offline';
import { AppProvider, useApp } from '../state/app';
import { Bird } from '../ui/Bird';
import { Button, T } from '../ui/kit';
import { useTheme } from '../ui/theme';

void SplashScreen.preventAutoHideAsync();

export default function Root() {
  const [loaded, error] = useFonts({ Nunito_500Medium, Nunito_600SemiBold, Nunito_700Bold, Nunito_800ExtraBold, ...Ionicons.font });
  if (!loaded && !error) return null;
  return <SafeAreaProvider><AppProvider><Gate /></AppProvider></SafeAreaProvider>;
}

function Gate() {
  const { status, failure, retry, locked, unlock } = useApp();
  const t = useTheme();
  useEffect(() => { if (status !== 'loading') { void SplashScreen.hideAsync(); prepareOffline().catch(() => {}); } }, [status]);
  useEffect(() => { if (locked && status === 'ready') void unlock(); }, [locked, status, unlock]);
  const full = { flex: 1, backgroundColor: t.hero, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 16 } as const;
  if (status === 'loading') return <View style={full}><Bird size={150} /></View>;
  if (status === 'failed') return <View style={full}><Bird size={150} pose="think" /><T v="title" tone="onHero" center>Chirp could not open your data</T><T tone="onHero2" center>{failure?.message}</T><Button kind="soft" title="Try again" onPress={retry} /></View>;
  const ready = status === 'ready';
  // Unmounting the screens keeps open sheets from showing above the lock.
  if (locked && ready) return <View style={full}><Bird size={150} /><T v="title" tone="onHero">Chirp is locked</T><Button kind="soft" icon="lock-open" title="Unlock" onPress={unlock} /></View>;
  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <StatusBar style={t.scheme === 'dark' ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: t.bg } }}>
        <Stack.Protected guard={!ready}><Stack.Screen name="onboarding" /></Stack.Protected>
        <Stack.Protected guard={ready}>
          <Stack.Screen name="(tabs)" />
          {['entry', 'quick', 'account-edit', 'budget-edit', 'planned-edit'].map((n) => <Stack.Screen key={n} name={n} options={{ presentation: 'modal' }} />)}
          {['account', 'budgets', 'planned', 'goals', 'debts', 'reports', 'categories', 'settings', 'forecast'].map((n) => <Stack.Screen key={n} name={n} />)}
        </Stack.Protected>
      </Stack>
    </View>
  );
}
