import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { forecast } from '../core/analytics';
import { addDays, shortDate } from '../core/dates';
import { currency, formatMoney, parseAmount, sum } from '../core/money';
import { symbolOf, useApp, useQuery } from '../state/app';
import { LineChart } from '../ui/charts';
import { AmountField, Async, Button, Card, Empty, Icon, Money, Row, Screen, Section, Segmented, T } from '../ui/kit';
import { radius, useTheme } from '../ui/theme';

const LIQUID = ['cash', 'ewallet', 'bank', 'savings'];
export default function Forecast() {
  const { repo, today, prefs } = useApp();
  const t = useTheme();
  const [span, setSpan] = useState<'30' | '60' | '90'>('30');
  const [ask, setAsk] = useState('');
  const hidden = prefs.hide === '1';
  const days = Number(span);
  const q = useQuery(async (r) => ({ items: await r.flowItems(addDays(today, 90)), open: sum((await r.accountsWithBase()).filter((a) => LIQUID.includes(a.type)).map((a) => a.baseBalance)) }), [today]);
  return (
    <Screen back title="Forecast">
      <Segmented label="How far ahead" value={span} onChange={setSpan} options={[{ value: '30', label: '30 days' }, { value: '60', label: '60 days' }, { value: '90', label: '90 days' }]} />
      <Async q={q}>{({ items, open }) => {
        if (!items.length) return <Empty icon="analytics-outline" title="Nothing to forecast yet" body="Add your bills and paydays first. The forecast is built from them." action="Add a planned item" onAction={() => router.push('/planned-edit')} />;
        const f = forecast(open, items, today, days);
        let cost: number | null = null;
        let bad = '';
        if (ask.trim()) try { cost = parseAmount(ask, currency(repo.base).exponent); if (cost <= 0) { cost = null; bad = 'Enter an amount above zero'; } } catch (e) { bad = (e as Error).message; }
        const after = cost === null ? 0 : f.lowest.balance - cost;
        let run = open;
        return (
          <>
            <View style={{ backgroundColor: t.hero, borderRadius: radius.xl, padding: 20, gap: 10 }}>
              <View><T v="small" tone="onHero2">Lowest point, {shortDate(f.lowest.date)}</T><Money value={f.lowest.balance} code={repo.base} v="hero" tone="onHero" trim hidden={hidden} /></View>
              <View style={{ flexDirection: 'row', gap: 10 }}>{([['Coming in', f.inflow], ['Going out', f.outflow], ['At the end', f.closing]] as const).map(([l, v]) => <View key={l} style={{ flex: 1 }}><T v="small" tone="onHero2">{l}</T><Money value={v} code={repo.base} tone="onHero" trim hidden={hidden} /></View>)}</View>
            </View>
            {f.lowest.balance < 0 && <Card style={{ backgroundColor: t.negativeSoft, flexDirection: 'row', gap: 10 }}><Icon name="alert-circle" color={t.negative} /><T tone="negative" style={{ flex: 1 }}>You would run short around {shortDate(f.lowest.date)}. Move a payment or set money aside before then.</T></Card>}
            <Section title="Can I afford it?">
              <Card style={{ gap: 12 }}>
                <AmountField symbol={symbolOf(repo.base)} label="It costs" value={ask} onChange={setAsk} error={bad || undefined} />
                {cost !== null && <View accessibilityLiveRegion="polite" style={{ flexDirection: 'row', gap: 10 }}><Icon name={after >= 0 ? 'checkmark-circle' : 'close-circle'} color={after >= 0 ? t.positive : t.negative} size={24} /><T style={{ flex: 1 }} tone={after >= 0 ? 'positive' : 'negative'}>{after >= 0 ? `Yes, going by your planned items. Your lowest point would be ${hidden ? '••••' : formatMoney(after, repo.base, { trim: true })}.` : `Not without running short. You would be ${hidden ? '••••' : formatMoney(-after, repo.base, { trim: true })} under around ${shortDate(f.lowest.date)}.`}</T></View>}
              </Card>
            </Section>
            {!hidden && <Section title="Projected balance"><Card style={{ gap: 8 }}><LineChart key={span} step points={f.points.map((p) => ({ date: p.date, value: p.balance }))} code={repo.base} label="Projected balance" /></Card></Section>}
            <T v="small" tone="ink3">Starts from cash, e-wallets, bank and savings. Only planned items are included, so everyday spending is not.</T>
            <Section title="What happens when"><Card pad={false}>{items.filter((i) => i.date <= addDays(today, days)).map((i, n) => { run += i.amount; return <Row key={i.ruleId + i.date} first={n === 0} title={i.name} subtitle={i.date < today ? `${shortDate(i.date)}, overdue` : shortDate(i.date)} right={<View style={{ alignItems: 'flex-end' }}><Money value={i.amount} code={repo.base} sign trim tone={i.amount > 0 ? 'positive' : 'ink'} hidden={hidden} /><Money value={run} code={repo.base} v="tiny" trim tone={run < 0 ? 'negative' : 'ink3'} hidden={hidden} /></View>} />; })}</Card></Section>
            <Button kind="soft" title="Edit planned items" onPress={() => router.push('/planned')} />
          </>
        );
      }}</Async>
    </Screen>
  );
}
