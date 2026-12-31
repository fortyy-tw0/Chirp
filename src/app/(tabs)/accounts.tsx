import { router } from 'expo-router';
import { useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { change, totals } from '../../core/analytics';
import { addDays, addMonths, type Day, monthEnd, monthStart, relativeDay, shortDate, WEEKDAYS, weekday } from '../../core/dates';
import { balanceInsights, type Insight } from '../../core/insights';
import { formatMoney, sum } from '../../core/money';
import { useApp, useQuery, useSubmit } from '../../state/app';
import { useInsight } from '../../state/said';
import { AccountGrid } from '../../ui/AccountGrid';
import { Async, Card, Empty, Icon, IconButton, Money, Phrase, Row, Screen, Section, Sheet, T, Tap } from '../../ui/kit';
import { MascotBanner } from '../../ui/MascotBanner';
import { useWide } from '../../ui/Sidebar';
import { Grow, Marker } from '../../ui/motion';
import { EntryCard, useEntryMenu } from '../../ui/shared';
import { font, radius, useTheme } from '../../ui/theme';

const TITLE = 'Accounts', SUBTITLE = 'Manage your wallets and balances';
const add = () => router.push('/account-edit');

export default function Accounts() {
  const { repo, prefs, today, setPref, toast } = useApp();
  const t = useTheme();
  const wide = useWide();
  const narrow = useWindowDimensions().width < 350;
  const [held, setHeld] = useState(false);
  const [menu, setMenu] = useState<string | null>(null);
  const { submit, busy } = useSubmit();
  const entry = useEntryMenu();
  const hidden = prefs.hide === '1';
  const asList = prefs.accountView === 'list';
  const until = monthEnd(addMonths(monthStart(today), 1));
  const q = useQuery(async (r) => ({ list: await r.accountsWithBase(), archived: await r.accounts({ archived: true }) }));
  const more = useQuery(async (r) => {
    const days = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
    const [first, flow, rows, income, ...past] = await Promise.all([r.firstDay(), r.flowItems(until), r.daily(addDays(today, -29), today), r.transactions({ type: 'income', to: today, limit: 3 }), ...days.map((d) => r.accountsWithBase(d))]);
    // Before the first entry there are only opening balances, which say nothing about that day.
    return { flow, income, history: days.map((date, i) => ({ date, value: date === today || (first && date >= first) ? sum(past[i].map((a) => a.baseBalance)) : null })), spent30: first && first <= addDays(today, -29) ? totals(rows).expense : null };
  }, [today, until]);
  const all = q.data?.list ?? [];
  // The heading sits in the mascot's scene, except on a page with nothing on it yet.
  const plain = !!q.data && all.length === 0;
  const at = all.findIndex((a) => a.id === menu);
  const open = all[at];
  const pick = (run: () => void) => () => { setMenu(null); run(); };
  const shift = (d: -1 | 1) => pick(() => void submit(() => repo.moveAccount(open.id, d), () => {}));
  return (
    <Screen scroll={!held} title={plain ? TITLE : undefined} subtitle={SUBTITLE} actions={<IconButton soft icon="add" label="Add account" onPress={add} />}>
      <Async q={q}>{({ list, archived }) => {
        const net = sum(list.map((a) => a.baseBalance));
        const known = more.data?.history.filter((h) => h.value !== null) ?? [];
        const moved = known.length > 1 ? change(net, known[0].value!) : null;
        const banner = (
          <MascotBanner hero card={wide} pose="smile" top={<View style={{ marginBottom: 6 }}><T v="display" accessibilityRole="header">{TITLE}</T><T tone="ink2">{SUBTITLE}</T></View>}>
            <View testID="net-worth" style={{ flexDirection: 'row', alignItems: 'center' }}>
              <View style={{ flex: 1, gap: 2 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <T v="caps" tone="ink2">Net worth</T>
                  {!!moved && <View accessible accessibilityLabel={`${moved > 0 ? 'Up' : 'Down'} ${Math.abs(moved)}% since ${shortDate(known[0].date)}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}><Icon name={moved > 0 ? 'trending-up' : 'trending-down'} size={14} color={moved > 0 ? t.positive : t.negative} /><T v="label" tone={moved > 0 ? 'positive' : 'negative'}>{Math.abs(moved)}%</T></View>}
                </View>
                <Money count value={net} code={repo.base} v={narrow || Math.abs(net) >= 1e8 ? 'title' : 'display'} hidden={hidden} />
              </View>
              <View style={{ marginRight: -10, marginVertical: -6 }}><IconButton icon={hidden ? 'eye-off-outline' : 'eye-outline'} color={t.ink3} label={hidden ? 'Show amounts' : 'Hide amounts'} onPress={() => void setPref('hide', hidden ? '0' : '1')} /></View>
            </View>
          </MascotBanner>
        );
        const facts = more.data && <>
          <Insights compact={!wide} list={balanceInsights({ today, code: repo.base, hidden, accounts: list, history: more.data.history, flow: more.data.flow, until, spent30: more.data.spent30 })} />
          <Balances compact={!wide} points={more.data.history} code={repo.base} hidden={hidden} />
        </>;
        return (
          <>
            {list.length === 0 ? <Empty icon="wallet-outline" pose="hello" title="No accounts yet" body="Add cash, a bank account or a card. Every entry belongs to one." action="Add account" onAction={add} /> : (
              <>
                {/* The scene reaches up behind the buttons, so they stay in front of it. */}
                {wide ? (
                  <View style={{ gap: 12 }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'flex-end', zIndex: 1 }}>
                      <Tap label="Add account" onPress={add} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, height: 44, paddingHorizontal: 18, borderRadius: radius.pill, backgroundColor: t.primarySoft }}><Icon name="add" size={20} color={t.primary} /><T v="heading" tone="primary">Add account</T></Tap>
                    </View>
                    <View style={{ flexDirection: 'row', gap: 20, marginTop: -40 }}>
                      <View style={{ flex: 1 }}>{banner}</View>
                      <View style={{ flex: 1, paddingTop: 52, gap: 12 }}>{facts}</View>
                    </View>
                  </View>
                ) : (
                  <View>
                    <View style={{ flexDirection: 'row', gap: 8, zIndex: 1 }}>
                      <IconButton soft icon="people-outline" label="Debts" onPress={() => router.push('/debts')} />
                      <View style={{ flex: 1 }} />
                      <IconButton soft icon="flag-outline" label="Goals" onPress={() => router.push('/goals')} />
                      <IconButton soft icon="add" label="Add account" onPress={add} />
                    </View>
                    <View style={{ marginTop: 8 }}>{banner}</View>
                    <View style={{ flexDirection: 'row', gap: 12, marginTop: 14, minHeight: 112 }}>{facts}</View>
                  </View>
                )}
                <View style={{ gap: 12 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                    <T v="small" tone="ink3" style={{ flex: 1 }}>{list.length > 1 ? 'Press and hold a card to rearrange it.' : 'Tap a card to see its entries.'}</T>
                    <View accessibilityRole="radiogroup" accessibilityLabel="Card layout" style={{ flexDirection: 'row', backgroundColor: t.surface, borderRadius: radius.pill, padding: 3 }}>
                      <View style={{ flexDirection: 'row' }}>
                      <Marker index={asList ? 1 : 0} count={2} color={t.primarySoft} radius={radius.pill} />
                      {([['grid', 'grid', 'Grid view'], ['list', 'menu', 'List view']] as const).map(([v, icon, label]) => {
                        const on = asList === (v === 'list');
                        return <Tap key={v} role="radio" selected={on} label={label} onPress={() => void setPref('accountView', v)} style={{ width: 44, height: 36, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={17} color={on ? t.primary : t.ink3} /></Tap>;
                      })}
                      </View>
                    </View>
                  </View>
                  <AccountGrid accounts={list} list={asList} hidden={hidden} onHold={setHeld} onMenu={(a) => setMenu(a.id)} onOpen={(a) => router.push({ pathname: '/account', params: { id: a.id } })} onReorder={(ids) => void submit(() => repo.orderAccounts(ids), () => {})} />
                </View>
                {!!more.data?.income.length && <Section title="Recent income" action="View all" onAction={() => router.navigate({ pathname: '/activity', params: { type: 'income' } })}><View style={{ gap: 12 }}>{more.data.income.map((x) => <EntryCard key={x.id} x={x} onMenu={() => entry.open(x)} day={x.localDate >= addDays(today, -1) ? relativeDay(x.localDate, today) : shortDate(x.localDate)} hidden={hidden} />)}</View></Section>}
              </>
            )}
            {archived.length > 0 && <Section title="Archived"><Card pad={false}>{archived.map((a, i) => <Row key={a.id} first={i === 0} title={a.name} subtitle="Tap to restore" onPress={() => submit(() => repo.restoreAccount(a.id), () => toast({ message: `${a.name} restored` }))} />)}</Card></Section>}
          </>
        );
      }}</Async>
      {entry.sheet}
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

/** `compact` cards stand side by side under the scene on phones and tablets. */
function Insights({ list, compact }: { list: Insight[]; compact: boolean }) {
  const t = useTheme();
  const say = useInsight(list, 'saidBalance');
  return (
    <View style={[{ backgroundColor: t.surface, borderRadius: radius.xl, paddingVertical: 12, gap: 4 }, compact ? { flex: 1.45, paddingHorizontal: 16 } : { flexGrow: 1, paddingHorizontal: 18 }]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <T v="caps" tone="primary" accessibilityRole="header" style={font.black}>Insight</T>
        <Tap label="Forecast cash flow" onPress={() => router.push('/forecast')} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 6 }}><T v="small" tone="ink2">{compact ? 'Forecast' : 'Forecast cash flow'}</T><Icon name="chevron-forward" size={14} color={t.ink3} /></Tap>
      </View>
      <View testID="balance-insight"><Phrase text={say.text} style={compact && { fontSize: 11.5, lineHeight: 16 }} /></View>
    </View>
  );
}

/** Net worth at the end of each of the last seven days, measured from zero. Tap a day to read it. */
function Balances({ points, code, hidden, compact }: { compact: boolean; points: { date: Day; value: number | null }[]; code: string; hidden: boolean }) {
  const t = useTheme();
  const tight = useWindowDimensions().width < 360;
  const [at, setAt] = useState(points.length - 1);
  const top = Math.max(1, ...points.map((p) => Math.abs(p.value ?? 0)));
  const on = points[at];
  const text = (v: number | null) => (v === null ? 'No entries yet' : hidden ? '••••' : formatMoney(v, code));
  return (
    <View testID="daily-balance" style={[{ backgroundColor: t.surface, borderRadius: radius.xl, paddingTop: 14, paddingBottom: 10, gap: 8 }, compact ? { flex: 1, paddingHorizontal: 12, justifyContent: 'space-between' } : { paddingHorizontal: 18 }]}>
      {compact
        ? <View style={{ paddingHorizontal: 4, gap: 2 }}><T v="caps" tone="ink3" lines={1} style={tight ? { fontSize: 9, letterSpacing: 0 } : { fontSize: 9.5, letterSpacing: 0.6 }}>Daily balance</T><T v="tiny" lines={1}>{on.value === null || hidden ? text(on.value) : formatMoney(on.value, code, { trim: true })}</T></View>
        : <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><T v="caps" tone="ink3">Daily balance</T><T v="label">{shortDate(on.date)}, {text(on.value)}</T></View>}
      <View style={{ flexDirection: 'row' }}>{points.map((p, i) => {
        const flat = p.value === null || hidden;
        return (
          <Tap key={p.date} role="radio" selected={i === at} label={`${shortDate(p.date)}, ${hidden ? 'hidden' : text(p.value)}`} onPress={() => setAt(i)} style={{ flex: 1, alignItems: 'center', gap: 5 }}>
            <View style={{ height: 40, justifyContent: 'flex-end' }}><Grow delay={150 + i * 45} style={{ width: compact ? 6 : 8, borderRadius: 4, height: flat ? 8 : Math.max(8, (Math.abs(p.value!) / top) * 40), backgroundColor: flat ? t.line : p.value! < 0 ? t.negative : i === at ? t.mark : t.markSoft }} /></View>
            <T v="tiny" tone={i === at ? 'ink' : 'ink3'}>{WEEKDAYS[weekday(p.date)][0]}</T>
          </Tap>
        );
      })}</View>
    </View>
  );
}
