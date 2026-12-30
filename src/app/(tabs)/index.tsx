import { router, useIsFocused } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { change, comparableRanges, dailySeries, forecast, inRange, LIQUID, streak, totals } from '../../core/analytics';
import { addDays, addMonths, diffDays, longDate, monthEnd, monthName, monthStart, shortDate, WEEKDAYS, weekday, weekStart } from '../../core/dates';
import { formatMoney, sum } from '../../core/money';
import type { DueItem } from '../../db/types';
import { useApp, useQuery, useSubmit } from '../../state/app';
import type { Pose } from '../../ui/Bird';
import { Async, Badge, Card, dueLabel, Empty, Icon, IconButton, Money, Screen, Section, Segmented, T, Tap } from '../../ui/kit';
import { MascotBanner } from '../../ui/MascotBanner';
import { Flicker, Grow } from '../../ui/motion';
import { BudgetLine, slot } from '../../ui/shared';
import { font, radius, useTheme } from '../../ui/theme';

export default function Home() {
  const { repo, today, prefs, setPref, toast } = useApp();
  const t = useTheme();
  const shown = useIsFocused();
  const [span, setSpan] = useState<'day' | 'week' | 'month'>('day');
  const { submit, busy } = useSubmit();
  const hidden = prefs.hide === '1';
  const firstDay = prefs.weekStart === '0' ? 0 : 1;
  const alertAt = Number(prefs.alertAt ?? 80);
  const q = useQuery(async (r) => {
    const from = addMonths(monthStart(today), -1);
    const [user, rows, budgets, due, recent, flow, accounts, days] = await Promise.all([
      r.user(), r.daily(from, monthEnd(today)), r.budgets(today, alertAt), r.due(addDays(today, 31)), r.transactions({ limit: 1 }), r.flowItems(monthEnd(addMonths(monthStart(today), 1))), r.accountsWithBase(), r.loggedDays(addDays(today, -400))]);
    return { user, rows, budgets, due, recent, flow, accounts, streak: streak(days, today) };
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
        const over = d.budgets.filter((b) => b.status.state === 'over');
        const near = d.budgets.filter((b) => b.status.state === 'near' || b.status.state === 'reached');
        const late = next.filter((x) => x.date <= today);
        const cmp = comparableRanges(today);
        const diff = change(month.expense, totals(inRange(d.rows, ...cmp.previous)).expense);
        const say: { text: string; go: string; pose: Pose } = !d.accounts.length ? { text: 'Start by adding the account you use most.', go: '/account-edit', pose: 'wave' }
          : over.length ? { text: `${over[0].name} is ${hidden ? '' : formatMoney(-over[0].status.remaining, base, { trim: true }) + ' '}over budget.${over.length > 1 ? ` ${over.length - 1} more ${over.length === 2 ? 'budget is' : 'budgets are'} over too.` : ''}`, go: '/budgets', pose: 'think' }
            : late.length ? { text: `${late.length === 1 ? `${late[0].rule.name} is` : `${late.length} planned items are`} waiting for you.`, go: '/planned', pose: 'think' }
              : near.length ? { text: `${near[0].name} has used ${near[0].status.percent}% of its budget.`, go: '/budgets', pose: 'think' }
                : diff !== null && diff <= -5 ? { text: `You have spent ${-diff}% less than by this day last month.`, go: '/reports', pose: 'cheer' }
                  : diff !== null && diff >= 10 ? { text: `Spending is ${diff}% higher than by this day last month.`, go: '/reports', pose: 'think' }
                    : d.recent.length ? { text: daily && !hidden ? `You are on track. You can spend ${daily} a day until ${shortDate(main!.range.end)}.` : 'Everything is on track.', go: '/budgets', pose: 'smile' } : { text: 'Log your first expense with the Add button.', go: '/entry', pose: 'wave' };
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

            <MascotBanner pose={say.pose} label={say.text} onPress={() => router.push(say.go as '/')}
              top={<View><T v="tiny" style={{ letterSpacing: 1 }}>{longDate(today).toUpperCase()}</T><T style={{ fontSize: 21, lineHeight: 27 }} accessibilityRole="header">{hello}, <T style={{ fontSize: 21, lineHeight: 27, ...font.heavy }}>{d.user.displayName}</T>!</T></View>}>
              <T>{say.text}</T>
            </MascotBanner>

            <View style={{ flexDirection: 'row', gap: 12 }}>
              <Tap label={hidden ? 'Last 7 days' : `Last 7 days, ${formatMoney(sum(week.map((x) => x.total)), base, { trim: true })} spent. Open reports`} onPress={() => router.push('/reports')} style={{ flex: 1, backgroundColor: t.surface, borderRadius: radius.xl, padding: 16, justifyContent: 'space-between', gap: 12 }}>
                <T v="label" tone="ink3">Last 7 days</T>
                <View style={{ flexDirection: 'row' }}>{week.map((x, i) => (
                  <View key={x.date} style={{ flex: 1, alignItems: 'center', gap: 6 }}>
                    <View style={{ height: 62, justifyContent: 'flex-end' }}><Grow delay={200 + i * 45} style={{ width: 8, borderRadius: 4, height: hidden ? 8 : Math.max(8, (x.total / top) * 62), backgroundColor: x.total && !hidden ? t.mark : t.line }} /></View>
                    <T v="tiny" tone={x.date === today ? 'ink' : 'ink3'}>{WEEKDAYS[weekday(x.date)][0]}</T>
                  </View>))}</View>
              </Tap>
              <View style={{ flex: 1, backgroundColor: t.surface, borderRadius: radius.xl, padding: 14, justifyContent: 'space-between', gap: 10 }}>
                <T v="heading">{span === 'day' ? 'Spent today' : span === 'week' ? 'This week' : 'This month'}</T>
                <View><Money count value={spent} code={base} v="title" hidden={hidden} />{daily && <T v="tiny" tone="ink3">{hidden ? '••••' : daily} a day to spend</T>}</View>
                <Segmented compact label="Time range" value={span} onChange={setSpan} options={[{ value: 'day', label: 'Day' }, { value: 'week', label: 'Week' }, { value: 'month', label: 'Month' }]} />
              </View>
            </View>

            {income.length > 0 && (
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
            )}

            {bills.length > 0 && (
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
            )}

            {d.flow.length > 0 && (
              <Section title="Monthly forecast" action="Details" onAction={() => router.push('/forecast')}>
                <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: radius.xl, padding: 18 }}>
                  {ends.map((e, i) => [i ? <Icon key="to" name="arrow-forward" size={18} color={t.mark} /> : null,
                    <View key={e.day} style={{ flex: 1 }}><T v="small" tone="ink3">End of {monthName(e.day, true)}</T><Money value={e.balance} code={base} v="title" tone={e.balance < 0 ? 'negative' : 'ink'} trim hidden={hidden} /></View>])}
                </Card>
              </Section>
            )}

            <Section title="Budgets" action={d.budgets.length ? 'Manage' : undefined} onAction={() => router.push('/budgets')}>
              {d.budgets.length ? <Card style={{ gap: 18, borderRadius: radius.xl, padding: 18 }}>{[...d.budgets].sort((a, b) => b.status.percent - a.status.percent).slice(0, 3).map((b) => <BudgetLine key={b.id} b={b} code={base} hidden={hidden} />)}</Card>
                : <Empty icon="pie-chart-outline" title="No budgets yet" body="Set a limit and Chirp works out how much you can spend each day." action="Create a budget" onAction={() => router.push('/budget-edit')} />}
            </Section>
          </>
        );
      }}</Async>
    </Screen>
  );
}
