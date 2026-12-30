import { router, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import { addDays, addMonths } from '../core/dates';
import { useApp, useQuery, useSubmit } from '../state/app';
import { LineChart } from '../ui/charts';
import { Async, Button, Card, Empty, goBack, IconButton, Money, Screen, Section, T } from '../ui/kit';
import { Glass } from '../ui/Glass';
import { ACCOUNT_TYPES, TxRow } from '../ui/shared';
import { radius, useTheme } from '../ui/theme';

export default function AccountScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { repo, today, prefs, toast } = useApp();
  const t = useTheme();
  const { submit, busy } = useSubmit();
  const hidden = prefs.hide === '1';
  const q = useQuery(async (r) => {
    const list = await r.accountsWithBase();
    const a = list.find((x) => x.id === id);
    const points = a ? await Promise.all(Array.from({ length: 13 }, async (_, i) => { const date = addDays(today, (i - 12) * 7); return { date, value: (await r.accounts({ asOf: date })).find((x) => x.id === id)!.balance }; })) : [];
    return { a, list, points, txs: await r.transactions({ accountId: id, from: addMonths(today, -3), limit: 100 }) };
  }, [id, today]);
  const a = q.data?.a;
  return (
    <Screen back title={a?.name ?? 'Account'} actions={a && <IconButton icon="create-outline" label="Edit account" onPress={() => router.push({ pathname: '/account-edit', params: { id } })} />}>
      <Async q={q}>{({ a, list, points, txs }) => {
        if (!a) return <Empty icon="wallet-outline" title="Account not found" body="It may have been archived." action="Back to accounts" onAction={() => router.navigate('/accounts')} />;
        const i = list.findIndex((x) => x.id === id);
        const owes = (a.type === 'credit' || a.type === 'loan') && a.balance <= 0;
        const ink = { color: t.ink };
        const add = (type: string) => () => router.push({ pathname: '/entry', params: { type, accountId: id } });
        return (
          <>
            <View style={{ borderRadius: radius.xl, padding: 20, gap: 4 }}>
              <Glass radius={radius.xl} color={t.cards[a.color % 8]} />
              <T v="small" style={ink}>{ACCOUNT_TYPES[a.type].label}, {a.currency}</T>
              <Money value={owes ? -a.balance : a.balance} code={a.currency} v="hero" style={ink} hidden={hidden} />
              <T v="small" style={ink}>{owes ? 'Amount owed' : 'Current balance'}{a.dueDay ? `, due every month on day ${a.dueDay}` : ''}</T>
              {!!a.creditLimit && <View style={{ flexDirection: 'row', gap: 6 }}><T v="small" style={ink}>Available credit</T><Money value={a.creditLimit + a.balance} code={a.currency} v="small" style={ink} hidden={hidden} /></View>}
              {a.currency !== repo.base && <View style={{ flexDirection: 'row', gap: 6 }}><T v="small" style={ink}>About</T><Money value={a.baseBalance} code={repo.base} v="small" style={ink} hidden={hidden} /></View>}
            </View>
            <View style={{ flexDirection: 'row', gap: 8 }}><Button kind="soft" title="Expense" onPress={add('expense')} style={{ flex: 1 }} /><Button kind="soft" title="Income" onPress={add('income')} style={{ flex: 1 }} /><Button kind="soft" title="Transfer" onPress={add('transfer')} style={{ flex: 1 }} /></View>
            {!hidden && <Section title="Last 12 weeks"><Card><LineChart points={points} code={a.currency} label={`${a.name} balance`} /></Card></Section>}
            <Section title="Last 3 months">{txs.length ? <Card pad={false}>{txs.map((x, n) => <TxRow key={x.id} x={x} first={n === 0} accountId={id} hidden={hidden} />)}</Card> : <Empty icon="receipt-outline" title="No recent entries" body="Entries that use this account show up here." />}</Section>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Button kind="ghost" title="Move up" icon="arrow-up" disabled={i === 0 || busy} onPress={() => submit(() => repo.moveAccount(id, -1), () => toast({ message: 'Order updated' }))} style={{ flex: 1 }} />
              <Button kind="ghost" title="Move down" icon="arrow-down" disabled={i === list.length - 1 || busy} onPress={() => submit(() => repo.moveAccount(id, 1), () => toast({ message: 'Order updated' }))} style={{ flex: 1 }} />
            </View>
            <Button kind="danger" title="Archive account" busy={busy} onPress={() => submit(() => repo.archiveAccount(id).catch((e: Error) => { throw new Error(e.message); }), () => { toast({ message: `${a.name} archived`, undo: () => repo.restoreAccount(id) }); goBack(); })} />
          </>
        );
      }}</Async>
    </Screen>
  );
}
