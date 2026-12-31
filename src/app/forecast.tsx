import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { byDay, type FlowItem, forecast, LIQUID, relief } from '../core/analytics';
import { addDays, type Day, diffDays, relativeDay, shortDate } from '../core/dates';
import { currency, formatMoney, parseAmount, sum } from '../core/money';
import { symbolOf, useApp, useQuery } from '../state/app';
import { FlowChart } from '../ui/charts';
import { AmountField, Async, Button, Card, DateField, Empty, Icon, Money, Row, Screen, Section, Segmented, T } from '../ui/kit';
import { AccountIcon } from '../ui/shared';
import { useTheme } from '../ui/theme';

/** The furthest day the forecast goes. */
const FAR = 365;
export default function Forecast() {
  const { repo, today, prefs } = useApp();
  const t = useTheme();
  const [span, setSpan] = useState<'7' | '30' | '90' | 'custom'>('30');
  const [until, setUntil] = useState<Day>(addDays(today, 60));
  const [ask, setAsk] = useState('');
  const hidden = prefs.hide === '1';
  const days = span === 'custom' ? Math.max(1, Math.min(FAR, diffDays(today, until))) : Number(span);
  const last = addDays(today, days);
  const q = useQuery(async (r) => ({ due: await r.flowItems(addDays(today, FAR)), logged: await r.loggedToday(today), accounts: await r.accountsWithBase() }), [today]);
  const say = (v: number) => (hidden ? '••••' : formatMoney(v, repo.base));
  const when = (d: Day) => (d === today ? 'today' : `on ${shortDate(d)}`);
  return (
    <Screen back centered title="Forecasted cash flow">
      <Segmented label="How far ahead" value={span} onChange={setSpan} options={[{ value: '7', label: '7 days' }, { value: '30', label: '30 days' }, { value: '90', label: '90 days' }, { value: 'custom', label: 'Custom' }]} />
      {span === 'custom' && <DateField label="Forecast until" value={until} today={today} min={addDays(today, 1)} max={addDays(today, FAR)} onChange={(d) => { if (d) setUntil(d); }} />}
      <Async q={q}>{({ due, logged, accounts }) => {
        const items: FlowItem[] = [...logged, ...due];
        if (!items.length) return <Empty icon="analytics-outline" pose="look" title="Nothing to forecast yet" body="Add your bills and paydays first. The forecast is built from them." action="Add a planned item" onAction={() => router.push('/planned-edit')} />;
        // What was recorded today is in the balance already, so the day starts from before it.
        const start = sum(accounts.filter((a) => LIQUID.includes(a.type)).map((a) => a.baseBalance)) - sum(logged.map((i) => i.amount));
        const f = forecast(start, items, today, days);
        const net = f.closing - start, low = f.lowest, short = low.balance < 0;
        const next = relief(items, low.date, last);
        const groups = byDay(items, today, last);
        let cost: number | null = null;
        let bad = '';
        if (ask.trim()) try { cost = parseAmount(ask, currency(repo.base).exponent); if (cost <= 0) { cost = null; bad = 'Enter an amount above zero'; } } catch (e) { bad = (e as Error).message; }
        const after = cost === null ? 0 : low.balance - cost;
        return (
          <>
            <Card style={{ gap: 16 }}>
              <View><T tone="ink2">By {shortDate(last)}, you’ll {net > 0 ? 'be ahead by' : net < 0 ? 'be behind by' : 'break even'}</T><Money value={net} code={repo.base} v="hero" sign tone={net > 0 ? 'positive' : net < 0 ? 'negative' : 'ink'} hidden={hidden} style={{ fontSize: 28, lineHeight: 36 }} /></View>
              {!hidden && <FlowChart key={days} points={f.points.map((p) => ({ date: p.date, value: p.balance - start, balance: p.balance }))} code={repo.base} />}
              <View style={{ flexDirection: 'row', gap: 10, borderTopWidth: 1, borderTopColor: t.line, paddingTop: 14 }}>
                {([['Coming in', f.inflow, t.positive], ['Going out', f.outflow, t.warn]] as const).map(([l, v, c]) => <View key={l} style={{ flex: 1, gap: 2 }}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}><View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: c }} /><T v="small" tone="ink2">{l}</T></View><Money value={v} code={repo.base} v="heading" hidden={hidden} /></View>)}
              </View>
            </Card>
            {groups.length > 0 && <Card style={{ backgroundColor: short ? t.warnSoft : t.primarySoft, flexDirection: 'row', alignItems: 'center', gap: 14 }}>
              <Icon name="time" size={24} color={short ? t.warn : t.primary} />
              <T style={{ flex: 1 }}>Money is tightest {when(low.date)}, when {short ? `you’re short by ${say(-low.balance)}` : `you have ${say(low.balance)}`}.{next ? ` ${next.name} brings in ${say(next.amount)} ${when(next.date)}.` : ''}</T>
            </Card>}
            {groups.length ? groups.map((g) => (
              <View key={g.day} style={{ gap: 8 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 4 }}><T v="label" tone="ink2" accessibilityRole="header">{relativeDay(g.day, today)}</T><Money value={g.net} code={repo.base} v="small" tone="ink2" sign hidden={hidden} /></View>
                <Card pad={false}>{g.items.map((i, n) => {
                  const a = accounts.find((x) => x.id === i.accountId);
                  const state = i.logged ? 'Logged' : i.date < today ? `Overdue since ${shortDate(i.date)}` : 'Planned';
                  return <Row key={i.ruleId + i.date + n} first={n === 0} title={i.name} subtitle={a ? `${a.name} · ${state}` : state} left={a && <AccountIcon a={a} />} onPress={i.logged ? undefined : () => router.push({ pathname: '/planned-edit', params: { id: i.ruleId } })} right={<Money value={i.amount} code={repo.base} sign tone={i.amount > 0 ? 'positive' : 'ink'} hidden={hidden} />} />;
                })}</Card>
              </View>
            )) : <T tone="ink2" center>Nothing planned until {shortDate(last)}.</T>}
            <Section title="Can I afford it?">
              <Card style={{ gap: 12 }}>
                <AmountField symbol={symbolOf(repo.base)} label="It costs" value={ask} onChange={setAsk} error={bad || undefined} />
                {cost !== null && <View accessibilityLiveRegion="polite" style={{ flexDirection: 'row', gap: 10 }}><Icon name={after >= 0 ? 'checkmark-circle' : 'close-circle'} color={after >= 0 ? t.positive : t.negative} size={24} /><T style={{ flex: 1 }} tone={after >= 0 ? 'positive' : 'negative'}>{after >= 0 ? `Yes, going by your planned items. Your lowest point would be ${say(after)}.` : `Not without running short. You would be ${say(-after)} under around ${shortDate(low.date)}.`}</T></View>}
              </Card>
            </Section>
            <T v="small" tone="ink3">Your balance counts cash, e-wallets, bank and savings. Only planned items are included, so everyday spending is not.</T>
            <Button kind="soft" title="Edit planned items" onPress={() => router.push('/planned')} />
          </>
        );
      }}</Async>
    </Screen>
  );
}
