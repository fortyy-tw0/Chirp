import { router, useIsFocused } from 'expo-router';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { AppState, View } from 'react-native';
import { byCategory, type DailyRow, dailySeries, forecast, inRange, LIQUID, streak, totals } from '../../core/analytics';
import { addDays, addMonths, diffDays, longDate, monthEnd, monthName, monthStart, shortDate, WEEKDAYS, weekday, weekStart } from '../../core/dates';
import { type Insight, insights, nextSaid, readSaid, textOf, writeSaid } from '../../core/insights';
import { formatMoney, sum } from '../../core/money';
import type { Category, DueItem } from '../../db/types';
import { useApp, useQuery, useSubmit } from '../../state/app';
import { Async, Badge, Card, dueLabel, Empty, Icon, IconButton, Money, Screen, Section, Segmented, T, Tap } from '../../ui/kit';
import { MascotBanner } from '../../ui/MascotBanner';
import { Flicker, Grow } from '../../ui/motion';
import { useWide } from '../../ui/Sidebar';
import { BudgetLine, slot, TxRow } from '../../ui/shared';
import { font, radius, space, useTheme } from '../../ui/theme';

export default function Home() {
  const { repo, today, prefs, setPref, toast } = useApp();
  const t = useTheme();
  const shown = useIsFocused();
  const wide = useWide();
  const [span, setSpan] = useState<'day' | 'week' | 'month'>('day');
  const { submit, busy } = useSubmit();
  const hidden = prefs.hide === '1';
  const firstDay = prefs.weekStart === '0' ? 0 : 1;
  const alertAt = Number(prefs.alertAt ?? 80);
  const q = useQuery(async (r) => {
    const from = addMonths(monthStart(today), -1);
    const [user, rows, budgets, due, recent, flow, accounts, days, categories, goals, debts] = await Promise.all([
      r.user(), r.daily(from, monthEnd(today)), r.budgets(today, alertAt), r.due(addDays(today, 31)), r.transactions({ limit: 5 }), r.flowItems(monthEnd(addMonths(monthStart(today), 1))), r.accountsWithBase(), r.loggedDays(addDays(today, -400)), r.categories(true), r.goals(), r.debts()]);
    return { user, rows, budgets, due, recent, flow, accounts, categories, goals, debts, streak: streak(days, today) };
  }, [today, alertAt]);
  const base = repo.base;
  const hour = new Date().getHours();
  const hello = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';

  return (
    <Screen>
      <Async q={q}>{(d) => {
        const from = span === 'day' ? today : span === 'week' ? weekStart(today, firstDay) : monthStart(today);
        const spent = totals(inRange(d.rows, from, today)).expense;
        const month = totals(inRange(d.rows, monthStart(today), today));
        const week = dailySeries(d.rows, addDays(today, -6), today);
        const top = Math.max(1, ...week.map((x) => x.total));
        // One line per planned item: its next open date.
        const next = d.due.filter((x, i) => d.due.findIndex((y) => y.rule.id === x.rule.id) === i);
        const income = next.filter((x) => x.rule.kind === 'income');
        const bills = next.filter((x) => x.rule.kind !== 'income');
        const owed = sum(bills.map((x) => -(d.flow.find((f) => f.ruleId === x.rule.id && f.date === x.date)?.amount ?? 0)));
        const open = sum(d.accounts.filter((a) => LIQUID.includes(a.type)).map((a) => a.baseBalance));
        const ends = [monthEnd(today), monthEnd(addMonths(monthStart(today), 1))].map((day) => ({ day, balance: forecast(open, d.flow, today, diffDays(today, day)).closing }));
        const main = d.budgets.find((b) => !b.categoryId);
        const daily = main && main.status.state !== 'over' && main.status.daysLeft > 0 ? formatMoney(main.status.perDay, base, { trim: true }) : null;
        const settle = (x: DueItem) => <Tap label={`Mark ${x.rule.name} as ${x.rule.kind === 'income' ? 'received' : 'paid'}`} disabled={busy} onPress={() => submit(() => repo.payOccurrence(x.rule.id, x.date, today, new Date().toTimeString().slice(0, 5)), () => toast({ message: `${x.rule.name} added`, undo: () => repo.reopenOccurrence(x.rule.id, x.date) }))} style={{ paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.pill, backgroundColor: t.accent }}><T v="label" tone="onAccent">{x.rule.kind === 'income' ? 'Received' : 'Paid'}</T></Tap>;
        const list = insights({
          today, code: base, hidden, streak: d.streak, hasEntries: d.recent.length > 0, rows: d.rows, categories: d.categories, budgets: d.budgets, accounts: d.accounts, goals: d.goals,
          planned: next.map((x) => ({ name: x.rule.name, income: x.rule.kind === 'income', date: x.date, amount: Math.abs(d.flow.find((f) => f.ruleId === x.rule.id && f.date === x.date)?.amount ?? 0) })),
        });
        const hi = <View><T v="tiny" style={{ letterSpacing: 1 }}>{longDate(today).toUpperCase()}</T><T style={{ fontSize: 21, lineHeight: 27 }} accessibilityRole="header">{hello}, <T style={{ fontSize: 21, lineHeight: 27, ...font.heavy }}>{d.user.displayName}</T>!</T></View>;
        const weekCard = (
              <Tap label={hidden ? 'Last 7 days' : `Last 7 days, ${formatMoney(sum(week.map((x) => x.total)), base, { trim: true })} spent. Open reports`} onPress={() => router.push('/reports')} style={{ flex: 1, backgroundColor: t.surface, borderRadius: radius.xl, padding: 16, justifyContent: 'space-between', gap: 12 }}>
                <T v="label" tone="ink3">Last 7 days</T>
                <View style={{ flexDirection: 'row' }}>{week.map((x, i) => (
                  <View key={x.date} style={{ flex: 1, alignItems: 'center', gap: 6 }}>
                    <View style={{ height: 62, justifyContent: 'flex-end' }}><Grow delay={200 + i * 45} style={{ width: 8, borderRadius: 4, height: hidden ? 8 : Math.max(8, (x.total / top) * 62), backgroundColor: x.total && !hidden ? t.mark : t.line }} /></View>
                    <T v="tiny" tone={x.date === today ? 'ink' : 'ink3'}>{WEEKDAYS[weekday(x.date)][0]}</T>
                  </View>))}</View>
              </Tap>
        );
        const spentCard = (
              <View style={{ flex: 1, backgroundColor: t.surface, borderRadius: radius.xl, padding: 14, justifyContent: 'space-between', gap: 10 }}>
                <T v="heading">{span === 'day' ? 'Spent today' : span === 'week' ? 'This week' : 'This month'}</T>
                <View><Money count value={spent} code={base} v="title" hidden={hidden} />{daily && <T v="tiny" tone="ink3">{hidden ? '••••' : daily} a day to spend</T>}</View>
                <Segmented compact label="Time range" value={span} onChange={setSpan} options={[{ value: 'day', label: 'Day' }, { value: 'week', label: 'Week' }, { value: 'month', label: 'Month' }]} />
              </View>
        );
        const incomeCard = income.length > 0 && (
              <Card style={{ gap: 14, borderRadius: radius.xl, padding: 18 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}><Icon name="calendar" size={30} color={t.mark} /><View style={{ flex: 1 }}><T v="heading" accessibilityRole="header">Upcoming</T><T v="small" tone="ink3">Planned and recurring income</T></View></View>
                {income.slice(0, 2).map((x) => (
                  <View key={x.rule.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                    <Badge icon={x.rule.icon ?? 'cash'} color={slot(t, x.rule.color)} size={38} />
                    <View style={{ flex: 1 }}><T lines={1} style={{ ...font.bold }}>{x.rule.name}</T><T v="small" tone="ink3">{shortDate(x.date)}</T></View>
                    <View style={{ alignItems: 'flex-end', gap: 4 }}><Money value={x.rule.amount} code={x.rule.currency} tone="positive" trim hidden={hidden} />{x.date <= today && settle(x)}</View>
                  </View>
                ))}
              </Card>
            );
        const billsPart = bills.length > 0 && (
              <View style={{ gap: 10 }}>
                <Tap label={`Payments due, ${bills.length} coming up. See all`} onPress={() => router.push('/planned')} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <View style={{ flex: 1 }}><T v="title">Payments due</T><T v="small" tone="ink3">{bills.length} {bills.length === 1 ? 'payment' : 'payments'} coming up</T></View>
                  <View style={{ alignItems: 'flex-end' }}><Money value={owed} code={base} v="heading" trim hidden={hidden} /><T v="tiny" tone="ink3">Total due</T></View>
                  <Icon name="chevron-forward" size={18} color={t.ink3} />
                </Tap>
                {bills.slice(0, 3).map((x) => (
                  <View key={x.rule.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: radius.xl, backgroundColor: t.surface }}>
                    <View style={{ width: 50, height: 52, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: t.sunken }}><T v="tiny" tone="ink3">{monthName(x.date, true)}</T><T v="title">{Number(x.date.slice(8))}</T></View>
                    <View style={{ flex: 1 }}><T lines={1} style={{ ...font.bold }}>{x.rule.name}</T><T v="small" tone={x.date < today ? 'negative' : 'ink3'}>{dueLabel(x.date, today)}</T></View>
                    <View style={{ alignItems: 'flex-end', gap: 4 }}><Money value={x.rule.amount} code={x.rule.currency} v="heading" trim hidden={hidden} />{x.date <= today && settle(x)}</View>
                  </View>
                ))}
              </View>
            );
        const forecastPart = d.flow.length > 0 && (
              <Section title="Monthly forecast" action="Details" onAction={() => router.push('/forecast')}>
                <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: radius.xl, padding: 18 }}>
                  {ends.map((e, i) => [i ? <Icon key="to" name="arrow-forward" size={18} color={t.mark} /> : null,
                    <View key={e.day} style={{ flex: 1 }}><T v="small" tone="ink3">End of {monthName(e.day, true)}</T><Money value={e.balance} code={base} v="title" tone={e.balance < 0 ? 'negative' : 'ink'} trim hidden={hidden} /></View>])}
                </Card>
              </Section>
            );
        const budgetsPart = (
            <Section title="Budgets" action={d.budgets.length ? 'Manage' : undefined} onAction={() => router.push('/budgets')}>
              {d.budgets.length ? <Card style={{ gap: 18, borderRadius: radius.xl, padding: 18 }}>{[...d.budgets].sort((a, b) => b.status.percent - a.status.percent).slice(0, 3).map((b) => <BudgetLine key={b.id} b={b} code={base} hidden={hidden} />)}</Card>
                : <Empty icon="pie-chart-outline" title="No budgets yet" body="Set a limit and Chirp works out how much you can spend each day." action="Create a budget" onAction={() => router.push('/budget-edit')} />}
            </Section>
        );
        if (wide) {
          const due = d.debts.filter((x) => x.direction === 'owed_to_me' && x.principal > x.paid);
          return (
            <>
              {d.streak > 0 && <Tap label={`${d.streak} day logging streak`} onPress={() => router.navigate('/activity')} style={{ alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 8, height: 40, paddingHorizontal: 14, borderRadius: radius.pill, backgroundColor: t.surface, marginBottom: -8 }}>
                <Flicker on={shown}><Icon name="flame" size={18} color={t.mark} /></Flicker><T v="label">{d.streak} day streak</T>
              </Tap>}
              {hi}
              <View style={{ flexDirection: 'row', gap: 20 }}>
                <Greeter card list={list} />
                <Shortcuts />
              </View>
              <View style={{ flexDirection: 'row', gap: 12 }}>
                {weekCard}
                <Split rows={inRange(d.rows, from, today)} categories={d.categories} span={span} hidden={hidden} />
                {spentCard}
              </View>
              <View style={{ flexDirection: 'row', gap: 20, alignItems: 'flex-start' }}>
                <View style={{ flex: 1, gap: space.xl }}>{incomeCard}{billsPart}{budgetsPart}</View>
                <View style={{ flex: 1, gap: space.xl }}>
                  {due.length > 0 && <Tap label="Money owed to you. Open debts" onPress={() => router.push('/debts')} style={{ backgroundColor: t.surface, borderRadius: radius.xl, padding: 18, gap: 10 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}><Icon name="cash" size={30} color={t.mark} /><View style={{ flex: 1 }}><T v="heading">Money owed to you</T><T v="small" tone="ink3">{due.length} {due.length === 1 ? 'person' : 'open debts'}{due.length === 1 ? `, ${due[0].person}` : ''}</T></View><Icon name="chevron-forward" size={18} color={t.ink3} /></View>
                    <Money value={sum(due.map((x) => x.principal - x.paid))} code={base} v="display" trim hidden={hidden} />
                  </Tap>}
                  {forecastPart}
                  {d.recent.length > 0 && <Section title="Recent entries" action="View all" onAction={() => router.navigate('/activity')}><Card pad={false}>{d.recent.map((x, i) => <TxRow key={x.id} x={x} first={i === 0} hidden={hidden} />)}</Card></Section>}
                </View>
              </View>
            </>
          );
        }
        return (
          <>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: -12 }}>
              {d.streak > 0 ? (
                <Tap label={`${d.streak} day logging streak`} onPress={() => router.navigate('/activity')} style={{ width: 50, height: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center', backgroundColor: t.surface }}>
                  <Flicker on={shown}><Icon name="flame" size={24} color={t.mark} /></Flicker>
                  <View style={{ position: 'absolute', top: -5, right: -7, minWidth: 23, height: 23, paddingHorizontal: 5, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: t.accent }}><T v="tiny" tone="onAccent">{d.streak}</T></View>
                </Tap>
              ) : <View />}
              <View style={{ flexDirection: 'row', gap: 6, paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.pill, backgroundColor: t.surface }}>
                <IconButton icon={hidden ? 'eye-off-outline' : 'eye-outline'} label={hidden ? 'Show amounts' : 'Hide amounts'} onPress={() => void setPref('hide', hidden ? '0' : '1')} />
                <IconButton icon="chatbubble-ellipses-outline" label="Quick entry" onPress={() => router.push('/quick')} />
                <IconButton icon="settings-outline" label="Settings" onPress={() => router.push('/settings')} />
              </View>
            </View>

            <Greeter list={list} top={hi} />

            <View style={{ flexDirection: 'row', gap: 12 }}>{weekCard}{spentCard}</View>
            {incomeCard}
            {billsPart}
            {forecastPart}
            {budgetsPart}
          </>
        );
      }}</Async>
    </Screen>
  );
}

/** The mascot and what it says. Each visit to Home, and each return to the app, brings the next insight. */
function Greeter({ list, top, card }: { list: Insight[]; top?: ReactNode; card?: boolean }) {
  const { repo, prefs } = useApp();
  const shown = useIsFocused();
  const [said, setSaid] = useState(() => nextSaid(list, readSaid(prefs.said)));
  const live = useRef({ list, shown });
  live.current = { list, shown };
  const away = useRef(false);
  useEffect(() => {
    if (!shown) { away.current = true; return; }
    const back = () => { if (away.current && live.current.shown) { away.current = false; setSaid((s) => nextSaid(live.current.list, s)); } };
    back();
    const sub = AppState.addEventListener('change', (s) => { if (s === 'background') away.current = true; else if (s === 'active') back(); });
    return () => sub.remove();
  }, [shown]);
  const key = writeSaid(said);
  // Only a memory of where the list got to, so a failed save is harmless.
  useEffect(() => { repo.setPref('said', key).catch(() => {}); }, [repo, key]);
  const say = textOf(list, said);
  return <MascotBanner card={card} pose={say.pose} label={say.text} onPress={() => router.push(say.go as '/')} top={top}><T>{say.text}</T></MascotBanner>;
}

const SHORTCUTS = [['Budgets', 'pie-chart', '/budgets'], ['Goals', 'flag', '/goals'], ['Debts', 'people', '/debts'], ['Planned', 'repeat', '/planned'], ['Forecast', 'analytics', '/forecast'], ['Reports', 'bar-chart', '/reports'], ['Categories', 'pricetags', '/categories'], ['Mascot', 'happy', '/mascot']] as const;
/** Wide screens only: phones reach these from Plan. */
function Shortcuts() {
  const t = useTheme();
  return (
    <View style={{ flex: 1, gap: 12 }}>
      <T v="heading" accessibilityRole="header">Quick actions</T>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 12 }}>{SHORTCUTS.map(([label, icon, to]) => (
        <Tap key={to} label={label} onPress={() => router.push(to)} style={{ width: '25%', alignItems: 'center', gap: 6 }}>
          <View style={{ width: 52, height: 48, borderRadius: radius.md, backgroundColor: t.surface, alignItems: 'center', justifyContent: 'center' }}><Icon name={`${icon}-outline`} size={22} color={t.primary} /></View>
          <T v="tiny" tone="ink2">{label}</T>
        </Tap>
      ))}</View>
    </View>
  );
}

/** Wide screens only: the biggest categories in the chosen range, as one bar and a short list. */
function Split({ rows, categories, span, hidden }: { rows: DailyRow[]; categories: Category[]; span: 'day' | 'week' | 'month'; hidden: boolean }) {
  const t = useTheme();
  const of = (id: string | null) => categories.find((c) => c.id === id);
  const all = byCategory(rows, 'expense', (id) => of(id)?.parentId ?? null);
  const total = sum(all.map((x) => x.total));
  const top = all.slice(0, 3).map((x) => ({ key: String(x.id), name: of(x.id)?.name ?? 'Uncategorized', color: slot(t, of(x.id)?.color), total: x.total, share: x.share }));
  const rest = total - sum(top.map((x) => x.total));
  const parts = rest > 0 ? [...top, { key: 'rest', name: 'Everything else', color: t.other, total: rest, share: 100 - sum(top.map((x) => x.share)) }] : top;
  return (
    <Tap label="Spending by category. Open reports" onPress={() => router.push('/reports')} style={{ flex: 1, backgroundColor: t.surface, borderRadius: radius.xl, padding: 16, gap: 12 }}>
      <T v="label" tone="ink3">Where {span === 'day' ? 'today' : `this ${span}`} went</T>
      {total > 0 ? <>
        <View style={{ flexDirection: 'row', gap: 2, height: 10, borderRadius: 5, overflow: 'hidden' }}>{parts.map((x) => <View key={x.key} style={{ flexGrow: x.total, flexBasis: 0, minWidth: 3, backgroundColor: x.color }} />)}</View>
        <View style={{ gap: 5 }}>{parts.map((x) => (
          <View key={x.key} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: x.color }} /><T v="small" lines={1} style={{ flex: 1 }}>{x.name}</T><T v="small" tone="ink2">{hidden ? '••' : `${x.share}%`}</T></View>))}</View>
      </> : <View style={{ flex: 1, justifyContent: 'center' }}><T v="small" tone="ink3">No spending in this period.</T></View>}
    </Tap>
  );
}
