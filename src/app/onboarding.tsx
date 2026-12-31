import { useRef, useState } from 'react';
import { Animated, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getLocales } from 'expo-localization';
import { CASH_GREEN } from '../core/colors';
import { monthStart } from '../core/dates';
import { CURRENCIES, currency, parseAmount } from '../core/money';
import { restoreBackup } from '../db/backup';
import { Repo } from '../db/repo';
import { addSampleData } from '../db/sample';
import type { AccountType } from '../db/types';
import { readAmount, symbolOf, useApp, useSubmit } from '../state/app';
import { pickText } from '../state/files';
import { Bird } from '../ui/Bird';
import { AmountField, Button, Chip, Field, Icon, IconButton, Screen, Select, T } from '../ui/kit';
import { ACCOUNT_TYPES } from '../ui/shared';
import { useTheme } from '../ui/theme';

const TYPES: AccountType[] = ['cash', 'bank', 'ewallet', 'savings', 'credit'];
export default function Onboarding() {
  const { db, today, reload, toast } = useApp();
  const t = useTheme();
  const { submit, busy, errors } = useSubmit();
  const win = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [step, setStep] = useState(0);
  const [name, setName] = useState('');
  const [base, setBase] = useState(() => { const c = getLocales()[0]?.currencyCode; return CURRENCIES.some((x) => x.code === c) ? c! : 'PHP'; });
  const [types, setTypes] = useState<AccountType[]>(['cash']);
  const [amounts, setAmounts] = useState<Partial<Record<AccountType, string>>>({});
  const [budget, setBudget] = useState('');
  const fade = useRef(new Animated.Value(1)).current;
  const go = (n: number) => { fade.setValue(0); setStep(n); Animated.timing(fade, { toValue: 1, duration: 260, useNativeDriver: false }).start(); };
  const exp = currency(base).exponent;
  const symbol = symbolOf(base);

  /** Nothing is written until the last step, so leaving halfway leaves no half-made profile. */
  const finish = (sample: boolean) => submit(async () => {
    const openings = types.map((ty) => ({ ty, v: readAmount(() => parseAmount(amounts[ty] || '0', exp), ty) }));
    const limit = budget.trim() && !sample ? readAmount(() => parseAmount(budget, exp), 'budget') : 0;
    const repo = (await Repo.open(db!)) ?? (await Repo.createUser(db!, name.trim() || 'friend', base));
    if (sample) await addSampleData(repo, today);
    else {
      let i = 0;
      for (const { ty, v } of openings) await repo.saveAccount({ name: ACCOUNT_TYPES[ty].label, type: ty, currency: base, opening: ty === 'credit' ? -v : v, color: ty === 'cash' ? CASH_GREEN : [0, 2, 6, 1][i++ % 4] });
      if (limit > 0) await repo.saveBudget({ categoryId: null, period: 'monthly', limit, anchor: monthStart(today), rollover: false }, today);
    }
    await repo.setPref('onboarded', '1');
    if (sample) await repo.setPref('sample', '1');
  }, () => { void reload(); });
  const restore = () => submit(async () => {
    const text = await pickText();
    if (!text) return false;
    await restoreBackup(db!, text);
    await (await Repo.open(db!))!.setPref('onboarded', '1');
    return true;
  }, (ok) => { if (ok) { toast({ message: 'Backup restored' }); void reload(); } });

  const dots = <View accessibilityLabel={`Step ${step} of 3`} style={{ flexDirection: 'row', gap: 6 }}>{[1, 2, 3].map((i) => <View key={i} style={{ height: 6, flex: 1, borderRadius: 6, backgroundColor: i <= step ? t.accent : t.sunken }} />)}</View>;
  if (step === 0) {
    // The words come first: the mascot takes the height that is left, so the page fits between a browser's bars without scrolling.
    const tall = win.height - insets.top - Math.max(0, insets.bottom - 16);
    const tight = tall < 640;
    const bird = Math.round(Math.max(72, Math.min(190, tall - (tight ? 462 : 522) - (win.width < 360 ? 40 : 0))));
    return (
      <Screen footer={<><Button title="Get started" onPress={() => go(1)} /><Button kind="soft" title="Explore with sample data" busy={busy} onPress={() => finish(true)} /><Button kind="ghost" title="Restore a backup" disabled={busy} onPress={restore} /></>}>
        <View style={{ alignItems: 'center', gap: tight ? 8 : 14, paddingTop: tight ? 0 : 24 }}><Bird size={bird} /><T v="display" center accessibilityRole="header">Know what you can spend today</T><T tone="ink2" center style={{ maxWidth: 320 }}>Chirp keeps your accounts, budgets and bills in one place, on this device.</T></View>
        <View style={{ gap: tight ? 8 : 16, alignSelf: 'center', maxWidth: 340 }}>
          {([['flash-outline', 'Type “coffee 120” and it is logged'], ['pie-chart-outline', 'Budgets that turn into a daily amount'], ['lock-closed-outline', 'No sign-up, no ads, works offline']] as const).map(([i, s]) => <View key={i} style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}><Icon name={i} color={t.primary} size={24} /><T style={{ flex: 1 }}>{s}</T></View>)}
        </View>
      </Screen>
    );
  }
  const head = <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><IconButton icon="chevron-back" label="Back" onPress={() => go(step - 1)} /><View style={{ flex: 1 }}>{dots}</View></View>;
  return (
    <Screen footer={step < 3 ? <Button title="Continue" disabled={step === 2 && !types.length} onPress={() => go(step + 1)} /> : <><Button title={budget.trim() ? 'Finish' : 'Finish without a budget'} busy={busy} onPress={() => finish(false)} /></>}>
      {head}
      <Animated.View style={{ opacity: fade, gap: 20 }}>
        {step === 1 && <>
          <View style={{ gap: 4 }}><T v="display" accessibilityRole="header">First, the basics</T><T tone="ink2">This stays on your device.</T></View>
          <Field label="What should we call you?" value={name} onChangeText={setName} placeholder="Optional" maxLength={40} autoCapitalize="words" returnKeyType="done" />
          <Select label="Main currency" value={base} onChange={setBase} hint="Totals use this currency. You can add accounts in others later, but the main one stays." options={CURRENCIES.map((c) => ({ value: c.code, label: `${c.name} (${c.code})` }))} />
        </>}
        {step === 2 && <>
          <View style={{ gap: 4 }}><T v="display" accessibilityRole="header">Where is your money?</T><T tone="ink2">Pick what you use. A rough balance is fine, and you can fix it any time.</T></View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{TYPES.map((ty) => <Chip key={ty} icon={ACCOUNT_TYPES[ty].icon} title={ACCOUNT_TYPES[ty].label} on={types.includes(ty)} onPress={() => setTypes(types.includes(ty) ? types.filter((x) => x !== ty) : TYPES.filter((x) => x === ty || types.includes(x)))} />)}</View>
          {types.map((ty) => <AmountField key={ty} symbol={symbol} label={ty === 'credit' ? 'Credit card, amount owed' : `${ACCOUNT_TYPES[ty].label} balance`} value={amounts[ty] ?? ''} onChange={(v) => setAmounts({ ...amounts, [ty]: v })} error={errors[ty]} />)}
          {!types.length && <T tone="warn">Pick at least one. Every entry needs an account.</T>}
        </>}
        {step === 3 && <>
          <View style={{ gap: 4 }}><T v="display" accessibilityRole="header">Set a monthly limit</T><T tone="ink2">Chirp divides what is left by the days remaining, so you always know today’s amount.</T></View>
          <AmountField symbol={symbol} label="Monthly spending limit" value={budget} onChange={setBudget} error={errors.budget} hint="Optional. You can add limits per category later." />
          {TYPES.filter((ty) => errors[ty]).map((ty) => <T key={ty} tone="negative">{ACCOUNT_TYPES[ty].label}: {errors[ty]}</T>)}
          {errors.name && <T tone="negative">{errors.name}</T>}
        </>}
      </Animated.View>
    </Screen>
  );
}
