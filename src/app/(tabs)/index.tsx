import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { byCategory, change, comparableRanges, inRange, streak, totals } from '../../core/analytics';
import { addDays, addMonths, longDate, monthEnd, monthName, monthStart, shortDate, weekStart } from '../../core/dates';
import { formatMoney } from '../../core/money';
import { useApp, useQuery, useSubmit } from '../../state/app';
import { Bird, type Pose } from '../../ui/Bird';
import { Donut } from '../../ui/charts';
import { Async, Badge, Button, Card, dueLabel, Empty, Icon, IconButton, type IconName, Money, Row, Screen, Section, Segmented, T, Tap } from '../../ui/kit';
import { BudgetLine, slot, TxRow } from '../../ui/shared';
import { radius, useTheme } from '../../ui/theme';

const SHORTCUTS: [string, IconName, string][] = [
  ['Quick entry', 'chatbubble-ellipses-outline', '/quick'], ['Budgets', 'pie-chart-outline', '/budgets'], ['Reports', 'bar-chart-outline', '/reports'],
  ['Planned', 'repeat-outline', '/planned'], ['Forecast', 'analytics-outline', '/forecast'], ['Goals', 'flag-outline', '/goals'], ['Debts', 'people-outline', '/debts'],
];

export default function Home() {
  const { repo, today, prefs, setPref, toast } = useApp();
  const t = useTheme();
  const [span, setSpan] = useState<'day' | 'week' | 'month'>('month');
  const { submit, busy } = useSubmit();
  const hidden = prefs.hide === '1';
  const firstDay = prefs.weekStart === '0' ? 0 : 1;
  const alertAt = Number(prefs.alertAt ?? 80);
  const q = useQuery(async (r) => {
    const from = addMonths(monthStart(today), -1);
    const [user, rows, budgets, due, recent, categories, accounts, days] = await Promise.all([
      r.user(), r.daily(from, monthEnd(today)), r.budgets(today, alertAt), r.due(addDays(today, 14)), r.transactions({ limit: 5 }), r.categories(true), r.accountsWithBase(), r.loggedDays(addDays(today, -400))]);
    return { user, rows, budgets, due, recent, categories, accounts, streak: streak(days, today) };
  }, [today, alertAt]);
  const base = repo.base;
  const hour = new Date().getHours();
  const hello = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';

  return (
    <Screen>
      <Async q={q}>{(d) => {
        const from = span === 'day' ? today : span === 'week' ? weekStart(today, firstDay) : monthStart(today);
        const rows = inRange(d.rows, from, today);
        const sums = totals(rows);
        const month = totals(inRange(d.rows, monthStart(today), today));
        const cats = new Map(d.categories.map((c) => [c.id, c]));
        const slices = byCategory(rows, 'expense', (id) => cats.get(id)?.parentId ?? null);
        const rest = slices.slice(4);
        const shown = slices.slice(0, 4).map((s) => ({ key: String(s.id), label: cats.get(s.id ?? '')?.name ?? 'Uncategorized', value: s.total, share: s.share, color: s.id ? slot(t, cats.get(s.id)?.color) : t.other }));
        if (rest.length) shown.push({ key: 'rest', label: 'Everything else', value: rest.reduce((a, s) => a + s.total, 0), share: rest.reduce((a, s) => a + s.share, 0), color: t.other });
        const over = d.budgets.filter((b) => b.status.state === 'over');
        const near = d.budgets.filter((b) => b.status.state === 'near' || b.status.state === 'reached');
        const late = d.due.filter((x) => x.date <= today);
        const cmp = comparableRanges(today);
        const diff = change(month.expense, totals(inRange(d.rows, ...cmp.previous)).expense);
        const say: { text: string; go: string; pose: Pose } = !d.accounts.length ? { text: 'Start by adding the account you use most.', go: '/account-edit', pose: 'wave' }
          : over.length ? { text: `${over[0].name} is ${hidden ? '' : formatMoney(-over[0].status.remaining, base, { trim: true }) + ' '}over budget.${over.length > 1 ? ` ${over.length - 1} more ${over.length === 2 ? 'budget is' : 'budgets are'} over too.` : ''}`, go: '/budgets', pose: 'think' }
            : late.length ? { text: `${late.length === 1 ? `${late[0].rule.name} is` : `${late.length} planned items are`} waiting for you.`, go: '/planned', pose: 'think' }
              : near.length ? { text: `${near[0].name} has used ${near[0].status.percent}% of its budget.`, go: '/budgets', pose: 'think' }
                : diff !== null && diff <= -5 ? { text: `You have spent ${-diff}% less than by this day last month.`, go: '/reports', pose: 'cheer' }
                  : diff !== null && diff >= 10 ? { text: `Spending is ${diff}% higher than by this day last month.`, go: '/reports', pose: 'think' }
                    : d.recent.length ? { text: 'Everything is on track.', go: '/reports', pose: 'smile' } : { text: 'Log your first expense with the yellow button.', go: '/entry', pose: 'wave' };
        const main = d.budgets.find((b) => !b.categoryId);
        return (
          <>
            <View style={{ backgroundColor: t.hero, borderRadius: radius.xl, padding: 20, gap: 14, overflow: 'hidden' }}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <View style={{ flex: 1 }}><T v="small" tone="onHero2">{longDate(today)}</T><T v="title" tone="onHero" accessibilityRole="header">{hello}, {d.user.displayName}</T></View>
                <IconButton icon={hidden ? 'eye-off-outline' : 'eye-outline'} color="#FFFFFF" label={hidden ? 'Show amounts' : 'Hide amounts'} onPress={() => void setPref('hide', hidden ? '0' : '1')} />
                <IconButton icon="settings-outline" color="#FFFFFF" label="Settings" onPress={() => router.push('/settings')} />
              </View>
              {main && main.status.state !== 'over' && main.status.daysLeft > 0 ? (
                <View><T v="small" tone="onHero2">Safe to spend each day</T><Money value={main.status.perDay} code={base} v="hero" tone="onHero" trim hidden={hidden} /><T v="small" tone="onHero2">{hidden ? '••••' : formatMoney(main.status.remaining, base, { trim: true })} left, {main.status.daysLeft} {main.status.daysLeft === 1 ? 'day' : 'days'} to go</T></View>
              ) : (
                <View><T v="small" tone="onHero2">Spent in {monthName(today)}</T><Money value={month.expense} code={base} v="hero" tone="onHero" trim hidden={hidden} /></View>
              )}
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: -20 }}>
                <Bird size={132} pose={say.pose} />
                <View style={{ width: 0, height: 0, borderTopWidth: 8, borderBottomWidth: 8, borderRightWidth: 10, borderTopColor: 'transparent', borderBottomColor: 'transparent', borderRightColor: t.surface }} />
                <Tap onPress={() => router.push(say.go as '/')} label={say.text} style={{ flex: 1, marginLeft: -4, marginBottom: 20, backgroundColor: t.surface, borderRadius: radius.lg, padding: 14, gap: 2 }}><T v="label" tone="primary">Chirp</T><T v="small" tone="ink2">{say.text}</T></Tap>
              </View>
            </View>

            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -16 }} contentContainerStyle={{ gap: 10, paddingHorizontal: 16 }}>
              {SHORTCUTS.map(([label, icon, to]) => (
                <Tap key={to} label={label} onPress={() => router.push(to as '/')} style={{ alignItems: 'center', gap: 6, width: 74 }}>
                  <View style={{ width: 56, height: 56, borderRadius: radius.lg, backgroundColor: t.surface, alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={23} color={t.primary} /></View>
                  <T v="tiny" tone="ink2" lines={1}>{label}</T>
                </Tap>
              ))}
            </ScrollView>

            <Card style={{ gap: 14 }}>
              <Segmented label="Time range" value={span} onChange={setSpan} options={[{ value: 'day', label: 'Today' }, { value: 'week', label: 'Week' }, { value: 'month', label: 'Month' }]} />
              <View style={{ flexDirection: 'row', gap: 12 }}>
                <View style={{ flex: 1 }}><T v="small" tone="ink3">Money in</T><Money value={sums.income} code={base} v="heading" tone="positive" trim hidden={hidden} /></View>
                <View style={{ flex: 1 }}><T v="small" tone="ink3">Money out</T><Money value={sums.expense} code={base} v="heading" trim hidden={hidden} /></View>
                <View style={{ flex: 1 }}><T v="small" tone="ink3">Net</T><Money value={sums.net} code={base} v="heading" tone={sums.net < 0 ? 'negative' : 'ink'} trim hidden={hidden} /></View>
              </View>
              {shown.length ? (
                <Tap label="Open spending report" onPress={() => router.push('/reports')} style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
                  {!hidden && <Donut slices={shown} code={base} total={sums.expense} size={124} />}
                  <View style={{ flex: 1, gap: 7 }}>{shown.map((s) => <View key={s.key} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><View style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: s.color }} /><T v="small" style={{ flex: 1 }} lines={1}>{s.label}</T><T v="label">{s.share}%</T></View>)}</View>
                </Tap>
              ) : <T tone="ink2">No spending {span === 'day' ? 'today' : `this ${span}`} yet.</T>}
            </Card>

            {d.due.length > 0 && (
              <Section title="Coming up" action="See all" onAction={() => router.push('/planned')}>
                <Card pad={false}>
                  {d.due.slice(0, 4).map((x, i) => (
                    <Row key={x.rule.id + x.date} first={i === 0} title={x.rule.name} subtitle={`${dueLabel(x.date, today)}, ${shortDate(x.date)}`} left={<Badge icon={x.rule.icon ?? 'repeat'} color={slot(t, x.rule.color)} />}
                      right={<View style={{ alignItems: 'flex-end', gap: 4 }}><Money value={(x.rule.kind === 'income' ? 1 : -1) * x.rule.amount} code={x.rule.currency} sign tone={x.rule.kind === 'income' ? 'positive' : 'ink'} trim hidden={hidden} />
                        {x.date <= today && <Tap label={`Mark ${x.rule.name} as ${x.rule.kind === 'income' ? 'received' : 'paid'}`} disabled={busy} onPress={() => submit(() => repo.payOccurrence(x.rule.id, x.date, today, new Date().toTimeString().slice(0, 5)), () => toast({ message: `${x.rule.name} added`, undo: () => repo.reopenOccurrence(x.rule.id, x.date) }))} style={{ paddingHorizontal: 12, paddingVertical: 6, borderRadius: 10, backgroundColor: t.primarySoft }}><T v="label" tone="primary">{x.rule.kind === 'income' ? 'Received' : 'Paid'}</T></Tap>}</View>} />
                  ))}
                </Card>
              </Section>
            )}

            <Section title="Budgets" action={d.budgets.length ? 'Manage' : undefined} onAction={() => router.push('/budgets')}>
              {d.budgets.length ? <Card style={{ gap: 18 }}>{[...d.budgets].sort((a, b) => b.status.percent - a.status.percent).slice(0, 3).map((b) => <BudgetLine key={b.id} b={b} code={base} hidden={hidden} />)}</Card>
                : <Empty icon="pie-chart-outline" title="No budgets yet" body="Set a limit and Chirp works out how much you can spend each day." action="Create a budget" onAction={() => router.push('/budget-edit')} />}
            </Section>

            <Section title="Recent" action={d.recent.length ? 'See all' : undefined} onAction={() => router.navigate('/activity')}>
              {d.recent.length ? <Card pad={false}>{d.recent.map((x, i) => <TxRow key={x.id} x={x} first={i === 0} hidden={hidden} />)}</Card>
                : <Empty icon="receipt-outline" title="Nothing logged yet" body="Entries you add will show up here." action="Add an entry" onAction={() => router.push('/entry')} />}
            </Section>
            {d.streak > 1 && <T v="small" tone="ink3" center>You have logged something {d.streak} days in a row.</T>}
            {!d.accounts.length && <Button title="Add an account" onPress={() => router.push('/account-edit')} />}
          </>
        );
      }}</Async>
    </Screen>
  );
}
