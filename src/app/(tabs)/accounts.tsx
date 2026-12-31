import { router } from 'expo-router';
import { type ReactNode, useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { totals } from '../../core/analytics';
import { addDays, addMonths, type Day, monthEnd, monthStart, shortDate, WEEKDAYS, weekday } from '../../core/dates';
import { balanceInsights, type Insight } from '../../core/insights';
import { formatMoney, sum } from '../../core/money';
import type { Account } from '../../db/types';
import { useApp, useQuery, useSubmit } from '../../state/app';
import { useInsight } from '../../state/said';
import { AccountGrid } from '../../ui/AccountGrid';
import { Async, Card, Empty, Icon, IconButton, Money, Row, Screen, Section, Sheet, T, Tap } from '../../ui/kit';
import { MascotBanner } from '../../ui/MascotBanner';
import { useWide } from '../../ui/Sidebar';
import { Grow, Marker } from '../../ui/motion';
import { radius, useTheme } from '../../ui/theme';

const TITLE = 'Accounts', SUBTITLE = 'Manage your wallets and balances';
const add = () => router.push('/account-edit');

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
  const hide = () => void setPref('hide', hidden ? '0' : '1');
  const q = useQuery(async (r) => ({ list: await r.accountsWithBase(), archived: await r.accounts({ archived: true }) }));
  const all = q.data?.list ?? [];
  // On a wide screen the heading sits in the mascot's scene.
  const ownHeading = wide && (!q.data || all.length > 0);
  const at = all.findIndex((a) => a.id === menu);
  const open = all[at];
  const pick = (run: () => void) => () => { setMenu(null); run(); };
  const shift = (d: -1 | 1) => pick(() => void submit(() => repo.moveAccount(open.id, d), () => {}));
  return (
    <Screen scroll={!held} title={ownHeading ? undefined : TITLE} subtitle={SUBTITLE} actions={<><IconButton soft icon={hidden ? 'eye-off-outline' : 'eye-outline'} label={hidden ? 'Show amounts' : 'Hide amounts'} onPress={hide} /><IconButton soft icon="add" label="Add account" onPress={add} /></>}>
      <Async q={q}>{({ list, archived }) => {
        const own = sum(list.filter((a) => a.baseBalance > 0).map((a) => a.baseBalance));
        const owe = -sum(list.filter((a) => a.baseBalance < 0).map((a) => a.baseBalance));
        const heading = <View style={{ marginBottom: 6 }}><T v="display" accessibilityRole="header">{TITLE}</T><T tone="ink2">{SUBTITLE}</T></View>;
        const banner = (
          <MascotBanner hero card={wide} top={wide && heading} pose="smile">
            <View><T v="small" tone="ink2">Net worth</T><Money count value={own - owe} code={repo.base} v={narrow || Math.abs(own - owe) >= 1e8 ? 'title' : 'display'} hidden={hidden} /></View>
            {owe > 0 && <View style={{ flexDirection: 'row', gap: 10 }}>
              <View style={{ flex: 1 }}><T v="tiny" tone="ink3">You own</T><Money value={own} code={repo.base} v="label" trim hidden={hidden} /></View>
              <View style={{ flex: 1 }}><T v="tiny" tone="ink3">You owe</T><Money value={owe} code={repo.base} v="label" trim hidden={hidden} /></View>
            </View>}
          </MascotBanner>
        );
        return (
          <>
            {list.length === 0 ? <Empty icon="wallet-outline" title="No accounts yet" body="Add cash, a bank account or a card. Every entry belongs to one." action="Add account" onAction={() => router.push('/account-edit')} /> : (
              <>
                {wide ? <Overview list={list} hidden={hidden} hide={hide} banner={banner} /> : banner}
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

/** The top of the page on a wide screen: the mascot's scene beside an insight and the last seven balances. */
function Overview({ list, hidden, hide, banner }: { list: Account[]; hidden: boolean; hide: () => void; banner: ReactNode }) {
  const { repo, today } = useApp();
  const t = useTheme();
  const until = monthEnd(addMonths(monthStart(today), 1));
  const q = useQuery(async (r) => {
    const days = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
    const [first, flow, rows, ...past] = await Promise.all([r.firstDay(), r.flowItems(until), r.daily(addDays(today, -29), today), ...days.map((d) => r.accountsWithBase(d))]);
    // Before the first entry there are only opening balances, which say nothing about that day.
    return { flow, history: days.map((date, i) => ({ date, value: date === today || (first && date >= first) ? sum(past[i].map((a) => a.baseBalance)) : null })), spent30: first && first <= addDays(today, -29) ? totals(rows).expense : null };
  }, [today, until]);
  return (
    <View style={{ gap: 12 }}>
      {/* The scene below reaches up behind these buttons, so they stay in front of it. */}
      <View style={{ flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: 8, zIndex: 1 }}>
        <IconButton soft icon={hidden ? 'eye-off-outline' : 'eye-outline'} label={hidden ? 'Show amounts' : 'Hide amounts'} onPress={hide} />
        <Tap label="Add account" onPress={add} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, height: 44, paddingHorizontal: 18, borderRadius: radius.pill, backgroundColor: t.primarySoft }}><Icon name="add" size={20} color={t.primary} /><T v="heading" tone="primary">Add account</T></Tap>
      </View>
      <View style={{ flexDirection: 'row', gap: 20, marginTop: -40 }}>
        <View style={{ flex: 1 }}>{banner}</View>
        <View style={{ flex: 1, paddingTop: 52, gap: 12 }}>{q.data && <>
          <Insights list={balanceInsights({ today, code: repo.base, hidden, accounts: list, history: q.data.history, flow: q.data.flow, until, spent30: q.data.spent30 })} />
          <Balances points={q.data.history} code={repo.base} hidden={hidden} />
        </>}</View>
      </View>
    </View>
  );
}

function Insights({ list }: { list: Insight[] }) {
  const t = useTheme();
  const say = useInsight(list, 'saidBalance');
  return (
    <View style={{ flexGrow: 1, backgroundColor: t.surface, borderRadius: radius.xl, paddingHorizontal: 18, paddingVertical: 12, gap: 4 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <T v="heading" tone="primary" accessibilityRole="header">Insight</T>
        <Tap label="Forecast cash flow" onPress={() => router.push('/forecast')} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 6 }}><T v="small" tone="ink2">Forecast cash flow</T><Icon name="chevron-forward" size={14} color={t.ink3} /></Tap>
      </View>
      <View testID="balance-insight"><T>{say.text}</T></View>
    </View>
  );
}

/** Net worth at the end of each of the last seven days, measured from zero. Tap a day to read it. */
function Balances({ points, code, hidden }: { points: { date: Day; value: number | null }[]; code: string; hidden: boolean }) {
  const t = useTheme();
  const [at, setAt] = useState(points.length - 1);
  const top = Math.max(1, ...points.map((p) => Math.abs(p.value ?? 0)));
  const on = points[at];
  const text = (v: number | null) => (v === null ? 'No entries yet' : hidden ? '••••' : formatMoney(v, code));
  return (
    <View testID="daily-balance" style={{ backgroundColor: t.surface, borderRadius: radius.xl, paddingHorizontal: 18, paddingTop: 14, paddingBottom: 10, gap: 8 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><T v="label" tone="ink3">Daily balance</T><T v="label">{shortDate(on.date)}, {text(on.value)}</T></View>
      <View style={{ flexDirection: 'row' }}>{points.map((p, i) => {
        const flat = p.value === null || hidden;
        return (
          <Tap key={p.date} role="radio" selected={i === at} label={`${shortDate(p.date)}, ${hidden ? 'hidden' : text(p.value)}`} onPress={() => setAt(i)} style={{ flex: 1, alignItems: 'center', gap: 5 }}>
            <View style={{ height: 40, justifyContent: 'flex-end' }}><Grow delay={150 + i * 45} style={{ width: 8, borderRadius: 4, height: flat ? 8 : Math.max(8, (Math.abs(p.value!) / top) * 40), backgroundColor: flat ? t.line : p.value! < 0 ? t.negative : i === at ? t.mark : t.markSoft }} /></View>
            <T v="tiny" tone={i === at ? 'ink' : 'ink3'}>{WEEKDAYS[weekday(p.date)][0]}</T>
          </Tap>
        );
      })}</View>
    </View>
  );
}
