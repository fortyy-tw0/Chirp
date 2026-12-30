import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { sum } from '../../core/money';
import type { AccountType } from '../../db/types';
import { useApp, useQuery, useSubmit } from '../../state/app';
import { Async, Card, Empty, IconButton, Money, Row, Screen, Section, Segmented, T } from '../../ui/kit';
import { ACCOUNT_TYPES, AccountCard } from '../../ui/shared';
import { radius, useTheme } from '../../ui/theme';

export default function Accounts() {
  const { repo, prefs, setPref, toast } = useApp();
  const t = useTheme();
  const [view, setView] = useState<'all' | 'own' | 'owe'>('all');
  const { submit } = useSubmit();
  const hidden = prefs.hide === '1';
  const q = useQuery(async (r) => ({ list: await r.accountsWithBase(), archived: await r.accounts({ archived: true }) }));
  return (
    <Screen title="Accounts" subtitle="Everything you own and owe" actions={<><IconButton soft icon={hidden ? 'eye-off-outline' : 'eye-outline'} label={hidden ? 'Show amounts' : 'Hide amounts'} onPress={() => void setPref('hide', hidden ? '0' : '1')} /><IconButton soft icon="add" label="Add account" onPress={() => router.push('/account-edit')} /></>}>
      <Async q={q}>{({ list, archived }) => {
        const own = sum(list.filter((a) => a.baseBalance > 0).map((a) => a.baseBalance));
        const owe = -sum(list.filter((a) => a.baseBalance < 0).map((a) => a.baseBalance));
        const visible = list.filter((a) => view === 'all' || (view === 'own') === (a.type !== 'credit' && a.type !== 'loan'));
        return list.length === 0 ? <Empty icon="wallet-outline" title="No accounts yet" body="Add cash, a bank account or a card. Every entry belongs to one." action="Add account" onAction={() => router.push('/account-edit')} /> : (
          <>
            <View style={{ backgroundColor: t.hero, borderRadius: radius.xl, padding: 20, gap: 14 }}>
              <View><T v="small" tone="onHero2">Net worth</T><Money value={own - owe} code={repo.base} v="hero" tone="onHero" hidden={hidden} /></View>
              <View style={{ flexDirection: 'row', gap: 12 }}>
                <View style={{ flex: 1 }}><T v="small" tone="onHero2">You own</T><Money value={own} code={repo.base} v="heading" tone="onHero" hidden={hidden} /></View>
                <View style={{ flex: 1 }}><T v="small" tone="onHero2">You owe</T><Money value={owe} code={repo.base} v="heading" tone="onHero" hidden={hidden} /></View>
              </View>
            </View>
            <Segmented label="Show accounts" value={view} onChange={setView} options={[{ value: 'all', label: 'All' }, { value: 'own', label: 'What I own' }, { value: 'owe', label: 'What I owe' }]} />
            {(Object.keys(ACCOUNT_TYPES) as AccountType[]).map((type) => {
              const g = visible.filter((a) => a.type === type);
              if (!g.length) return null;
              return (
                <View key={type} style={{ gap: 10 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><T v="heading" accessibilityRole="header">{ACCOUNT_TYPES[type].group}</T><Money value={sum(g.map((a) => a.baseBalance))} code={repo.base} tone="ink2" hidden={hidden} /></View>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>{g.map((a) => <AccountCard key={a.id} a={a} hidden={hidden} onPress={() => router.push({ pathname: '/account', params: { id: a.id } })} />)}</View>
                </View>
              );
            })}
            {visible.length === 0 && <T tone="ink2" center>Nothing in this view.</T>}
            {archived.length > 0 && <Section title="Archived"><Card pad={false}>{archived.map((a, i) => <Row key={a.id} first={i === 0} title={a.name} subtitle="Tap to restore" onPress={() => submit(() => repo.restoreAccount(a.id), () => toast({ message: `${a.name} restored` }))} />)}</Card></Section>}
          </>
        );
      }}</Async>
    </Screen>
  );
}
