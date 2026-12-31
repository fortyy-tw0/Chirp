import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Animated, Image, PanResponder, View } from 'react-native';
import { addDays, addMonths, clockAt, type Day, relativeDay, time12 } from '../core/dates';
import { sum } from '../core/money';
import type { Account, Tx } from '../db/types';
import { useApp, useQuery, useSubmit } from '../state/app';
import { pickImage } from '../state/files';
import { LineChart } from '../ui/charts';
import { useReduced } from '../ui/motion';
import { Async, Badge, Button, Card, Confirm, Empty, goBack, Icon, IconButton, type IconName, Money, Row, Screen, Sheet, T, Tap } from '../ui/kit';
import { ACCOUNT_TYPES, slot, txView } from '../ui/shared';
import { BrandMark, CardFill, cardLook } from '../ui/BrandMark';
import { font, radius, useTheme } from '../ui/theme';

const PAGE = 60;
type Open = 'stats' | 'qr' | 'help' | 'delete' | null;

export default function AccountScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { repo, today, prefs, toast } = useApp();
  const t = useTheme();
  const { submit, busy } = useSubmit();
  const [open, setOpen] = useState<Open>(null);
  const [menu, setMenu] = useState<Tx | null>(null);
  const [closed, setClosed] = useState<Day[]>([]);
  const [limit, setLimit] = useState(PAGE);
  const hidden = prefs.hide === '1';
  const q = useQuery(async (r) => {
    const list = await r.accountsWithBase();
    const a = list.find((x) => x.id === id);
    if (!a) return { list, txs: [], recent: [], points: [], qr: null };
    const [txs, recent, qr, points] = await Promise.all([
      r.transactions({ accountId: id, limit: limit + 1 }), r.transactions({ accountId: id, from: addMonths(today, -3) }), a.hasQr ? r.accountQr(id) : null,
      Promise.all(Array.from({ length: 13 }, async (_, i) => { const date = addDays(today, (i - 12) * 7); return { date, value: (await r.accounts({ asOf: date })).find((x) => x.id === id)!.balance }; }))]);
    return { a, list, txs, recent, points, qr };
  }, [id, today, limit]);
  const a = q.data?.a;
  const all = q.data?.list ?? [];
  const at = all.findIndex((x) => x.id === a?.id);
  const go = (d: -1 | 1) => { const n = all[at + d]; if (n) { setLimit(PAGE); setClosed([]); router.setParams({ id: n.id }); } };
  const signed = (x: Tx) => txView(x, a!.id).amount;
  const chooseQr = () => void submit(async () => { const p = await pickImage(); if (p) await repo.setAccountQr(a!.id, p).catch((e: Error) => { throw new Error(e.message); }); return p; }, (p) => { if (p) toast({ message: 'QR code saved' }); });

  return (
    <Screen back bare
      floating={a && <Tap testID="account-add" label="Add entry to this account" onPress={() => router.push({ pathname: '/entry', params: { accountId: a.id } })} style={{ width: 62, height: 62, borderRadius: 22, backgroundColor: t.accent, alignItems: 'center', justifyContent: 'center', boxShadow: '0 6px 18px rgba(0,0,0,0.25)' }}><Icon name="add" size={32} color={t.onAccent} /></Tap>}
      actions={a && <>
        <IconButton soft icon="trash-outline" color={t.negative} label="Delete account" onPress={() => setOpen('delete')} />
        <IconButton soft icon="archive-outline" label="Archive account" disabled={busy} onPress={() => void submit(() => repo.archiveAccount(a.id).catch((e: Error) => { throw new Error(e.message); }), () => { toast({ message: `${a.name} archived`, undo: () => repo.restoreAccount(a.id) }); goBack(); })} />
        <IconButton soft icon="create-outline" label="Edit account" onPress={() => router.push({ pathname: '/account-edit', params: { id: a.id } })} />
      </>}>
      <Async q={q}>{({ a, txs, recent, points, qr }) => {
        if (!a) return <Empty icon="wallet-outline" pose="look" title="Account not found" body="It may have been archived or deleted." action="Back to accounts" onAction={() => router.navigate('/accounts')} />;
        const owes = a.type === 'credit' || a.type === 'loan';
        const days: [Day, Tx[]][] = [];
        for (const x of txs.slice(0, limit)) { if (days[days.length - 1]?.[0] === x.localDate) days[days.length - 1][1].push(x); else days.push([x.localDate, [x]]); }
        const flow = recent.map(signed);
        const second = a.type === 'credit' ? { label: 'Available credit', value: a.creditLimit == null ? null : a.creditLimit + a.balance } : a.type === 'loan' ? { label: 'Paid so far', value: Math.max(0, a.balance - a.opening) } : { label: 'Spendable', value: Math.max(0, a.balance - (a.minBalance ?? 0)) };
        const tile = a.type === 'cash' ? null : owes ? { label: 'Payment due', text: a.dueDay ? `Day ${a.dueDay} of the month` : 'Not set' } : { label: 'Maintaining balance', text: a.minBalance ? null : 'Not set' };
        return (
          <>
            <Front a={a} hidden={hidden} prev={at > 0 ? () => go(-1) : undefined} next={at < all.length - 1 ? () => go(1) : undefined} />

            <View style={{ backgroundColor: t.surface, borderRadius: radius.xl, padding: 18, gap: 16 }}>
              <View style={{ flexDirection: 'row', gap: 12 }}>
                <View style={{ flex: 1, gap: 4 }}><View style={{ minHeight: 28, justifyContent: 'center' }}><T v="label" tone="ink3">{owes ? 'You owe' : 'Net balance'}</T></View><Money value={owes ? -a.balance : a.balance} code={a.currency} v="title" hidden={hidden} /></View>
                <View style={{ flex: 1, gap: 4 }}>
                  <View style={{ minHeight: 28, flexDirection: 'row', alignItems: 'center', gap: 6 }}><T v="label" tone="ink3" lines={1}>{second.label}</T><Tap label={`What ${second.label.toLowerCase()} means`} onPress={() => setOpen('help')} style={{ width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: t.sunken }}><Icon name="help" size={15} color={t.ink2} /></Tap></View>
                  {second.value === null ? <T v="title" tone="ink3">No limit set</T> : <Money value={second.value} code={a.currency} v="title" hidden={hidden} />}
                </View>
              </View>
              {tile && <Tap label={`${tile.label}. Edit`} onPress={() => router.push({ pathname: '/account-edit', params: { id: a.id } })} style={{ alignSelf: 'flex-start', minWidth: '70%', backgroundColor: t.sunken, borderRadius: radius.lg, paddingHorizontal: 16, paddingVertical: 12, gap: 2 }}><T v="tiny" tone="ink3">{tile.label}</T>{tile.text ? <T v="heading" tone={tile.text === 'Not set' ? 'ink3' : 'ink'}>{tile.text}</T> : <Money value={a.minBalance!} code={a.currency} v="heading" hidden={hidden} />}</Tap>}
              {a.currency !== repo.base && <View style={{ flexDirection: 'row', gap: 6 }}><T v="small" tone="ink3">About</T><Money value={a.baseBalance} code={repo.base} v="small" hidden={hidden} /></View>}
              <View style={{ flexDirection: 'row', gap: 10 }}>
                {([['Statistics', 'stats-chart', 'stats'], ['QR code', 'qr-code', 'qr']] as [string, IconName, Open][]).map(([label, icon, to]) => <Tap key={label} label={label} onPress={() => setOpen(to)} style={{ flex: 1, minHeight: 50, borderRadius: radius.lg, backgroundColor: t.sunken, flexDirection: 'row', gap: 9, alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={18} color={t.mark} /><T style={{ ...font.bold }}>{label}</T></Tap>)}
              </View>
            </View>

            <View style={{ gap: 14 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><Icon name="receipt" size={21} color={t.mark} /><T v="title" accessibilityRole="header">Transactions</T></View>
              {!days.length && <Empty icon="receipt-outline" pose="write" title="No entries yet" body="Entries that use this account show up here." />}
              {days.map(([day, l]) => {
                const shut = closed.includes(day);
                const total = sum(l.map(signed));
                return (
                  <View key={day} style={{ gap: 8 }}>
                    <Tap label={`${relativeDay(day, today)}, ${shut ? 'show' : 'hide'} entries`} onPress={() => setClosed(shut ? closed.filter((x) => x !== day) : [...closed, day])} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 36 }}>
                      <Icon name={shut ? 'caret-forward' : 'caret-down'} size={14} color={t.ink3} /><T v="label" tone="ink3" style={{ flex: 1 }}>{relativeDay(day, today)}</T>
                      <Money value={total} code={a.currency} sign v="small" tone={total > 0 ? 'positive' : 'ink2'} hidden={hidden} />
                    </Tap>
                    {!shut && l.map((x) => <Entry key={x.id} x={x} a={a} hidden={hidden} onMenu={() => setMenu(x)} />)}
                  </View>
                );
              })}
              {txs.length > limit && <Button kind="soft" title="Show more" onPress={() => setLimit(limit + PAGE)} />}
            </View>

            <Sheet open={open === 'stats'} onClose={() => setOpen(null)} title="Statistics">
              <T v="heading">Last 3 months</T>
              <View style={{ flexDirection: 'row', gap: 12 }}>
                {([['Money in', sum(flow.filter((v) => v > 0)), 'positive'], ['Money out', -sum(flow.filter((v) => v < 0)), 'ink']] as const).map(([l, v, tone]) => <Card key={l} style={{ flex: 1 }}><T v="small" tone="ink3">{l}</T><Money value={v} code={a.currency} v="heading" tone={tone} trim hidden={hidden} /></Card>)}
              </View>
              {!hidden && <><T v="heading">Balance, last 12 weeks</T><Card><LineChart points={points} code={a.currency} label={`${a.name} balance`} /></Card></>}
            </Sheet>
            <Sheet open={open === 'help'} onClose={() => setOpen(null)} title={second.label}>
              <T tone="ink2">{a.type === 'credit' ? 'Your credit limit minus what you owe now.' : a.type === 'loan' ? 'How much less you owe than when you added this loan.' : a.type === 'cash' ? 'All the cash you have in this account.' : 'Your balance minus the maintaining balance, the least your bank wants you to keep. Set it by editing the account.'}</T>
            </Sheet>
            <Sheet open={open === 'qr'} onClose={() => setOpen(null)} title="QR code">
              {qr ? <View style={{ alignSelf: 'center', padding: 14, borderRadius: radius.xl, backgroundColor: '#FFFFFF' }}><Image source={{ uri: qr }} accessibilityLabel={`QR code for ${a.name}`} resizeMode="contain" style={{ width: 264, height: 264 }} /></View> : <T tone="ink2">Save a picture of your own QR code from your bank or e-wallet, then show it here when someone pays you. It stays on this device and in your backups.</T>}
              <Button title={qr ? 'Replace picture' : 'Choose a picture'} icon="image-outline" busy={busy} onPress={chooseQr} />
              {qr && <Button kind="ghost" title="Remove picture" disabled={busy} onPress={() => void submit(() => repo.setAccountQr(a.id, null), () => toast({ message: 'QR code removed', undo: () => repo.setAccountQr(a.id, qr) }))} />}
            </Sheet>
            <Confirm open={open === 'delete'} onClose={() => setOpen(null)} title={`Delete ${a.name}?`} action="Delete for good"
              message="This removes the account, all of its entries and its planned items. It cannot be undone. Your other accounts keep the balances they have now. To keep the history, archive the account instead."
              onConfirm={() => void submit(() => repo.deleteAccount(a.id), () => { toast({ message: `${a.name} deleted` }); goBack(); })} />
          </>
        );
      }}</Async>
      <Sheet open={!!menu} onClose={() => setMenu(null)} title={menu ? txView(menu, a?.id).title : ''}>
        {menu && <Card pad={false}>
          <Row first title={menu.type.startsWith('debt') ? 'Open debts' : 'Edit'} left={<Icon name="create-outline" />} onPress={() => { const x = menu; setMenu(null); openEntry(x); }} />
          <Row title="Delete" left={<Icon name="trash-outline" color={t.negative} />} onPress={busy ? undefined : () => { const x = menu; setMenu(null); void submit(() => repo.deleteTx(x.id).catch((e: Error) => { throw new Error(e.message); }), () => toast({ message: 'Entry deleted', undo: () => repo.restoreTx(x.id) })); }} />
        </Card>}
      </Sheet>
    </Screen>
  );
}

const openEntry = (x: Tx) => router.push(x.type.startsWith('debt') ? '/debts' : { pathname: '/entry', params: { id: x.id } });

/** The large card. Swipe it, or use the arrows, to move to the next account. */
function Front({ a, hidden, prev, next }: { a: Account; hidden: boolean; prev?: () => void; next?: () => void }) {
  const t = useTheme();
  const look = cardLook(t, a);
  const ink = { color: look.ink };
  const owes = a.type === 'credit' || a.type === 'loan';
  const x = useRef(new Animated.Value(0)).current;
  const act = useRef({ prev, next });
  act.current = { prev: prev && (() => { from.current = -1; prev(); }), next: next && (() => { from.current = 1; next(); }) };
  const still = useReduced();
  const from = useRef(0);
  // The next card arrives from the side it was waiting on.
  useEffect(() => {
    x.setValue(still ? 0 : from.current * 280);
    from.current = 0;
    const s = Animated.spring(x, { toValue: 0, useNativeDriver: false, speed: 14, bounciness: 5 });
    s.start();
    return () => s.stop();
  }, [a.id, still, x]);
  const pan = useRef(PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 12 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
    onPanResponderMove: (_, g) => x.setValue(g.dx * ((g.dx < 0 ? act.current.next : act.current.prev) ? 0.8 : 0.2)),
    onPanResponderRelease: (_, g) => {
      const to = g.dx < -60 ? act.current.next : g.dx > 60 ? act.current.prev : undefined;
      to?.();
      Animated.spring(x, { toValue: 0, useNativeDriver: false, bounciness: 4 }).start();
    },
    onPanResponderTerminate: () => Animated.spring(x, { toValue: 0, useNativeDriver: false }).start(),
  })).current;
  const arrow = (to: (() => void) | undefined, icon: IconName, label: string) => <View style={{ width: 40 }}>{to && <IconButton icon={icon} color={t.ink3} label={label} onPress={to} />}</View>;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', marginHorizontal: -12 }}>
      {arrow(act.current.prev, 'chevron-back', 'Previous account')}
      <Animated.View {...pan.panHandlers} style={{ flex: 1, maxWidth: 420, marginHorizontal: 'auto', aspectRatio: 1.58, borderRadius: radius.xl, transform: [{ translateX: x }] }}>
        <CardFill color={look.fill} radius={radius.xl} />
        <View style={{ flex: 1, padding: 18, justifyContent: 'space-between' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            {look.brand ? <BrandMark brand={look.brand} size={44} /> : <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.24)', alignItems: 'center', justifyContent: 'center' }}><Icon name={ACCOUNT_TYPES[a.type].icon} size={23} color={ink.color} /></View>}
            <T v="heading" lines={2} accessibilityRole="header" style={[ink, { flex: 1 }]}>{a.name}</T>
            <T v="label" style={ink}>{ACCOUNT_TYPES[a.type].label}</T>
          </View>
          <View><T v="label" style={ink}>{owes ? 'Owed' : 'Balance'}</T><Money value={owes ? -a.balance : a.balance} code={a.currency} v="display" style={ink} hidden={hidden} /></View>
        </View>
      </Animated.View>
      {arrow(act.current.next, 'chevron-forward', 'Next account')}
    </View>
  );
}

function Entry({ x, a, hidden, onMenu }: { x: Tx; a: Account; hidden: boolean; onMenu: () => void }) {
  const t = useTheme();
  const v = txView(x, a.id);
  const other = x.type === 'transfer' ? (x.toAccountId === a.id ? `From ${x.accountName}` : `To ${x.toAccountName}`) : a.name;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: t.surface, borderRadius: radius.xl }}>
      <Tap testID="tx-row" onPress={() => openEntry(x)} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, paddingLeft: 14, paddingVertical: 14 }}>
        <Badge icon={v.icon} color={slot(t, x.categoryColor)} size={46} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <T lines={2} style={{ ...font.bold }}>{v.title}</T>
          <T v="small" tone="ink3">{time12(clockAt(x.occurredAt, x.tzOffsetMin))}</T>
          {!!x.categoryName && x.categoryName !== v.title && <T v="small" tone="ink3" lines={1}>{x.categoryName}</T>}
        </View>
        <View style={{ alignItems: 'flex-end', gap: 5, maxWidth: '50%' }}>
          <Money value={v.amount} code={v.code} sign v="heading" tone={v.incoming ? 'positive' : 'ink'} hidden={hidden} />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 9, paddingVertical: 4, borderRadius: 10, backgroundColor: t.sunken }}><Icon name={x.type === 'transfer' ? 'swap-horizontal' : ACCOUNT_TYPES[a.type].icon} size={12} color={t.ink2} /><T v="tiny" tone="ink2" lines={1} style={{ flexShrink: 1 }}>{other}</T></View>
        </View>
      </Tap>
      <IconButton icon="ellipsis-vertical" color={t.ink3} label={`Options for ${v.title}`} onPress={onMenu} />
    </View>
  );
}
