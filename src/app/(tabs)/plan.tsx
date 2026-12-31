import { router } from 'expo-router';
import { View } from 'react-native';
import { addDays } from '../../core/dates';
import { formatMoney, sum } from '../../core/money';
import { useApp, useQuery } from '../../state/app';
import { Async, Badge, Card, Row, Screen } from '../../ui/kit';
import { useWide } from '../../ui/Sidebar';
import { useTheme } from '../../ui/theme';

export default function Plan() {
  const { repo, today, prefs } = useApp();
  const t = useTheme();
  const wide = useWide();
  const q = useQuery(async (r) => ({ budgets: await r.budgets(today, Number(prefs.alertAt ?? 80)), rules: await r.rules(), due: await r.due(addDays(today, 30)), goals: await r.goals(), debts: await r.debts(), cats: await r.categories() }), [today]);
  const m = (v: number) => (prefs.hide === '1' ? '••••' : formatMoney(v, repo.base, { trim: true }));
  const count = (n: number, one: string, many = one + 's') => `${n} ${n === 1 ? one : many}`;
  return (
    <Screen title="Plan">
      <Async q={q}>{(d) => {
        const over = d.budgets.filter((b) => b.status.state === 'over').length;
        const late = d.due.filter((x) => x.date < today).length;
        const debt = (dir: string) => sum(d.debts.filter((x) => x.direction === dir).map((x) => x.principal - x.paid));
        const groups: [string, string, string, string, number][][] = [
          [['Budgets', 'pie-chart', d.budgets.length ? `${count(d.budgets.length, 'budget')}${over ? `, ${over} over` : ', all within limits'}` : 'Set your first limit', '/budgets', 0],
            ['Planned', 'repeat', d.rules.length ? `${count(d.due.length, 'item')} in the next 30 days${late ? `, ${late} overdue` : ''}` : 'Bills, subscriptions and paydays', '/planned', 3],
            ['Forecast', 'analytics', 'See your balance for the next 90 days', '/forecast', 6]],
          [['Goals', 'flag', d.goals.length ? `${m(sum(d.goals.map((g) => g.saved)))} set aside across ${count(d.goals.length, 'goal')}` : 'Save for something that matters', '/goals', 2],
            ['Debts', 'people', d.debts.length ? `You owe ${m(debt('i_owe'))}, owed ${m(debt('owed_to_me'))}` : 'What you owe and what others owe you', '/debts', 7]],
          [['Reports', 'bar-chart', 'Trends, categories and comparisons', '/reports', 0], ['Categories', 'pricetags', count(d.cats.length, 'category', 'categories'), '/categories', 4]],
        ];
        return <View style={{ gap: 14, ...(wide && { flexDirection: 'row', alignItems: 'flex-start' }) }}>{groups.map((g, i) => <Card key={i} pad={false} style={wide && { flex: 1 }}>{g.map(([title, icon, sub, to, c], j) => <Row key={to} first={j === 0} chevron title={title} subtitle={sub} left={<Badge icon={icon} color={t.series[c]} />} onPress={() => router.push(to as '/')} />)}</Card>)}</View>;
      }}</Async>
    </Screen>
  );
}
