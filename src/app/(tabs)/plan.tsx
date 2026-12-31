import { type Href, router } from 'expo-router';
import { useWindowDimensions, View } from 'react-native';
import { addDays } from '../../core/dates';
import { formatMoney, sum } from '../../core/money';
import { useApp, useQuery } from '../../state/app';
import { Async, Icon, Screen, T, Tap } from '../../ui/kit';
import { PlanIcon, type PlanIconName } from '../../ui/PlanIcon';
import { font, radius, useTheme } from '../../ui/theme';

const TILES: [string, string, Href][] = [['Forecast', 'analytics', '/forecast'], ['Categories', 'pricetags', '/categories'], ['Reports', 'bar-chart', '/reports'], ['Settings', 'settings', '/settings']];
export default function Plan() {
  const { repo, today, prefs } = useApp();
  const t = useTheme();
  const narrow = useWindowDimensions().width < 350;
  const q = useQuery(async (r) => ({ budgets: await r.budgets(today, Number(prefs.alertAt ?? 80)), rules: await r.rules(), due: await r.due(addDays(today, 30)), goals: await r.goals(), debts: await r.debts() }), [today]);
  const m = (v: number) => (prefs.hide === '1' ? '••••' : formatMoney(v, repo.base, { trim: true }));
  const count = (n: number, one: string) => `${n} ${n === 1 ? one : one + 's'}`;
  return (
    <Screen title="Plan" subtitle="Your budgets, goals and what comes next.">
      <Async q={q}>{(d) => {
        const over = d.budgets.filter((b) => b.status.state === 'over').length;
        const late = d.due.filter((x) => x.date < today).length;
        const open = (dir: string) => { const l = d.debts.filter((x) => x.direction === dir && x.principal > x.paid); return { n: l.length, left: sum(l.map((x) => x.principal - x.paid)) }; };
        const owe = open('i_owe'), owed = open('owed_to_me');
        const rows: [PlanIconName, string, string, Href][] = [
          ['budgets', 'Category budgets', d.budgets.length ? `${count(d.budgets.length, 'budget')} • ${over ? `${over} over the limit` : 'all within limits'}` : 'Set weekly, monthly or yearly limits.', '/budgets'],
          ['goals', 'Personal goals', d.goals.length ? `${count(d.goals.length, 'goal')} • ${m(sum(d.goals.map((g) => g.saved)))} set aside` : 'Save for something that matters.', '/goals'],
          ['debt', 'Debt', owe.n ? `${count(owe.n, 'debt')} • ${m(owe.left)} left to pay` : 'Track money you still owe.', '/debts'],
          ['owed', 'Money owed to you', owed.n ? `${count(owed.n, 'debt')} • ${m(owed.left)} left to collect` : 'Track money you lent.', { pathname: '/debts', params: { dir: 'owed_to_me' } }],
          ['planned', 'Planned payments', d.rules.length ? `${d.rules.length} planned • ${late ? `${late} overdue` : `${d.due.length} in the next 30 days`}` : 'Add bills, subscriptions and paydays.', '/planned'],
        ];
        return (
          <View style={{ gap: 10 }}>
            {rows.map(([icon, title, sub, to]) => (
              <Tap key={title} label={`${title}. ${sub}`} onPress={() => router.push(to)} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 72, paddingHorizontal: 18, paddingVertical: 14, borderRadius: radius.lg, backgroundColor: t.surface }}>
                <PlanIcon name={icon} />
                <View style={{ flex: 1, minWidth: 0, gap: 1 }}><T v="heading">{title}</T><T v="small" tone="ink2">{sub}</T></View>
                <Icon name="chevron-forward" size={17} color={t.ink3} />
              </Tap>
            ))}
            {[TILES.slice(0, 2), TILES.slice(2)].map((pair, i) => (
              <View key={i} style={{ flexDirection: 'row', gap: 10 }}>{pair.map(([title, icon, to]) => (
                <Tap key={title} label={title} onPress={() => router.push(to)} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: narrow ? 8 : 11, minHeight: 54, paddingHorizontal: narrow ? 12 : 16, borderRadius: radius.lg, backgroundColor: t.surface }}>
                  <Icon name={icon} size={18} color={t.mark} /><T lines={1} style={[font.bold, { flex: 1 }]}>{title}</T>{!narrow && <Icon name="chevron-forward" size={15} color={t.ink3} />}
                </Tap>
              ))}</View>
            ))}
          </View>
        );
      }}</Async>
    </Screen>
  );
}
