import { router } from 'expo-router';
import { useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { sum } from '../../core/money';
import { useApp, useQuery, useSubmit } from '../../state/app';
import { AccountGrid } from '../../ui/AccountGrid';
import { Async, Card, Empty, Icon, IconButton, Money, Row, Screen, Section, Sheet, T, Tap } from '../../ui/kit';
import { MascotBanner } from '../../ui/MascotBanner';
import { useWide } from '../../ui/Sidebar';
import { Marker } from '../../ui/motion';
import { radius, useTheme } from '../../ui/theme';

export default function Accounts() {
  const { repo, prefs, setPref, toast } = useApp();
  const t = useTheme();
  const wide = useWide();
  const narrow = useWindowDimensions().width < 350;
  const [held, setHeld] = useState(false);
  const [menu, setMenu] = useState<string | null>(null);
  const { submit, busy } = useSubmit();
  const hidden = prefs.hide === '1';
  const asList = prefs.accountView === 'list';
  const q = useQuery(async (r) => ({ list: await r.accountsWithBase(), archived: await r.accounts({ archived: true }) }));
  const all = q.data?.list ?? [];
  const at = all.findIndex((a) => a.id === menu);
  const open = all[at];
  const pick = (run: () => void) => () => { setMenu(null); run(); };
  const shift = (d: -1 | 1) => pick(() => void submit(() => repo.moveAccount(open.id, d), () => {}));
  return (
    <Screen scroll={!held} title="Accounts" subtitle="Manage your wallets and balances" actions={<><IconButton soft icon={hidden ? 'eye-off-outline' : 'eye-outline'} label={hidden ? 'Show amounts' : 'Hide amounts'} onPress={() => void setPref('hide', hidden ? '0' : '1')} /><IconButton soft icon="add" label="Add account" onPress={() => router.push('/account-edit')} /></>}>
      <Async q={q}>{({ list, archived }) => {
        const own = sum(list.filter((a) => a.baseBalance > 0).map((a) => a.baseBalance));
        const owe = -sum(list.filter((a) => a.baseBalance < 0).map((a) => a.baseBalance));
        return (
          <>
            {list.length === 0 ? <Empty icon="wallet-outline" title="No accounts yet" body="Add cash, a bank account or a card. Every entry belongs to one." action="Add account" onAction={() => router.push('/account-edit')} /> : (
              <>
                <MascotBanner card={wide} pose="smile">
                  <View><T v="small" tone="ink2">Net worth</T><Money count value={own - owe} code={repo.base} v={narrow || Math.abs(own - owe) >= 1e8 ? 'title' : 'display'} hidden={hidden} /></View>
                  {owe > 0 && <View style={{ flexDirection: 'row', gap: 10 }}>
                    <View style={{ flex: 1 }}><T v="tiny" tone="ink3">You own</T><Money value={own} code={repo.base} v="label" trim hidden={hidden} /></View>
                    <View style={{ flex: 1 }}><T v="tiny" tone="ink3">You owe</T><Money value={owe} code={repo.base} v="label" trim hidden={hidden} /></View>
                  </View>}
                </MascotBanner>
                <View style={{ gap: 12 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                    <T v="small" tone="ink3" style={{ flex: 1 }}>{list.length > 1 ? 'Press and hold a card to rearrange it.' : ''}</T>
                    <View accessibilityRole="radiogroup" accessibilityLabel="Card layout" style={{ flexDirection: 'row', backgroundColor: t.sunken, borderRadius: radius.pill, padding: 4 }}>
                      <View style={{ flexDirection: 'row' }}>
                      <Marker index={asList ? 1 : 0} count={2} color={t.accent} radius={radius.pill} />
                      {([['grid', 'grid', 'Grid view'], ['list', 'menu', 'List view']] as const).map(([v, icon, label]) => {
                        const on = asList === (v === 'list');
                        return <Tap key={v} role="radio" selected={on} label={label} onPress={() => void setPref('accountView', v)} style={{ width: 44, height: 38, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={18} color={on ? t.onAccent : t.ink3} /></Tap>;
                      })}
                      </View>
                    </View>
                  </View>
                  <AccountGrid accounts={list} list={asList} hidden={hidden} onHold={setHeld} onMenu={(a) => setMenu(a.id)} onOpen={(a) => router.push({ pathname: '/account', params: { id: a.id } })} onReorder={(ids) => void submit(() => repo.orderAccounts(ids), () => {})} />
                </View>
              </>
            )}
            {archived.length > 0 && <Section title="Archived"><Card pad={false}>{archived.map((a, i) => <Row key={a.id} first={i === 0} title={a.name} subtitle="Tap to restore" onPress={() => submit(() => repo.restoreAccount(a.id), () => toast({ message: `${a.name} restored` }))} />)}</Card></Section>}
          </>
        );
      }}</Async>
      <Sheet open={!!open} onClose={() => setMenu(null)} title={open?.name ?? ''}>
        {open && <Card pad={false}>
          <Row first title="Add expense" left={<Icon name="remove-circle-outline" />} onPress={pick(() => router.push({ pathname: '/entry', params: { type: 'expense', accountId: open.id } }))} />
          <Row title="Transfer" left={<Icon name="swap-horizontal" />} onPress={pick(() => router.push({ pathname: '/entry', params: { type: 'transfer', accountId: open.id } }))} />
          <Row title="Edit account" left={<Icon name="create-outline" />} onPress={pick(() => router.push({ pathname: '/account-edit', params: { id: open.id } }))} />
          {at > 0 && <Row title="Move earlier" left={<Icon name="arrow-back" />} onPress={busy ? undefined : shift(-1)} />}
          {at < all.length - 1 && <Row title="Move later" left={<Icon name="arrow-forward" />} onPress={busy ? undefined : shift(1)} />}
          <Row title="Archive" subtitle="Needs a zero balance" left={<Icon name="archive-outline" />} onPress={busy ? undefined : pick(() => void submit(() => repo.archiveAccount(open.id).catch((e: Error) => { throw new Error(e.message); }), () => toast({ message: `${open.name} archived`, undo: () => repo.restoreAccount(open.id) })))} />
        </Card>}
      </Sheet>
    </Screen>
  );
}
