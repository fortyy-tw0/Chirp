import { router } from 'expo-router';
import { View } from 'react-native';
import { shortDate } from '../core/dates';
import { sum } from '../core/money';
import { useApp, useQuery } from '../state/app';
import { Async, Card, Empty, IconButton, Money, Screen, Section, T, Tap } from '../ui/kit';
import { BudgetLine } from '../ui/shared';
import { radius, useTheme } from '../ui/theme';

export default function Budgets() {
  const { repo, today, prefs } = useApp();
  const t = useTheme();
  const hidden = prefs.hide === '1';
  const q = useQuery((r) => r.budgets(today, Number(prefs.alertAt ?? 80)), [today]);
  const edit = (id?: string) => router.push({ pathname: '/budget-edit', params: id ? { id } : {} });
  return (
    <Screen back title="Budgets" actions={<IconButton icon="add" label="New budget" onPress={() => edit()} />}>
      <Async q={q}>{(list) => {
        if (!list.length) return <Empty icon="pie-chart-outline" title="No budgets yet" body="Pick a category, set a limit, and see what is left each day." action="Create a budget" onAction={() => edit()} />;
        const monthly = list.filter((b) => b.categoryId && b.period === 'monthly');
        const all = sum(monthly.map((b) => b.status.allocated));
        const spent = sum(monthly.map((b) => b.status.spent));
        return (
          <>
            {monthly.length > 1 && (
              <View style={{ backgroundColor: t.hero, borderRadius: radius.xl, padding: 20, flexDirection: 'row', gap: 12 }}>
                {([['Budgeted', all], ['Spent', spent], [all - spent < 0 ? 'Over' : 'Left', Math.abs(all - spent)]] as const).map(([l, v]) => <View key={l} style={{ flex: 1 }}><T v="small" tone="onHero2">{l}</T><Money value={v} code={repo.base} v="heading" tone="onHero" trim hidden={hidden} /></View>)}
              </View>
            )}
            {monthly.length > 1 && <T v="small" tone="ink3">Totals above add up your monthly category budgets.</T>}
            <View style={{ gap: 12 }}>
              {list.map((b) => (
                <Tap key={b.id} testID="budget-card" label={`Edit ${b.name} budget`} onPress={() => edit(b.id)}>
                  <Card style={{ gap: 10 }}>
                    <BudgetLine b={b} code={repo.base} hidden={hidden} />
                    <T v="small" tone="ink3">{shortDate(b.range.start)} to {shortDate(b.range.end)}{b.status.carried > 0 ? ', includes money carried over' : ''}</T>
                  </Card>
                </Tap>
              ))}
            </View>
            {list.some((b) => b.history.length > 0) && (
              <Section title="Past periods">
                <Card style={{ gap: 14 }}>
                  {list.filter((b) => b.history.length).map((b) => (
                    <View key={b.id} style={{ gap: 6 }}><T v="label">{b.name}</T>
                      {[...b.history].reverse().slice(0, 3).map((h) => <View key={h.start} style={{ flexDirection: 'row', gap: 6 }}><T v="small" tone="ink2" style={{ flex: 1 }}>{shortDate(h.start)} to {shortDate(h.end)}</T><Money v="small" value={h.spent} code={repo.base} trim tone={h.spent > h.limit ? 'negative' : 'ink'} hidden={hidden} /><T v="small" tone="ink3">of</T><Money v="small" value={h.limit} code={repo.base} trim tone="ink3" hidden={hidden} /></View>)}
                    </View>
                  ))}
                </Card>
              </Section>
            )}
          </>
        );
      }}</Async>
    </Screen>
  );
}
