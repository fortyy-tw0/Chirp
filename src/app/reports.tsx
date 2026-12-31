import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { byCategory, change, dailySeries, inRange, monthlySeries, totals } from '../core/analytics';
import { addDays, addMonths, diffDays, monthEnd, monthName, monthStart, monthYear, shortDate } from '../core/dates';
import { divRound, percentOf, sum } from '../core/money';
import { toCsv } from '../db/backup';
import { useApp, useQuery, useSubmit } from '../state/app';
import { shareText } from '../state/files';
import { BarChart, Donut, FlowBars, LineChart } from '../ui/charts';
import { Async, Badge, Button, Card, Empty, IconButton, Money, Progress, Screen, Section, Segmented, T, Tap } from '../ui/kit';
import { slot } from '../ui/shared';
import { useTheme } from '../ui/theme';

type Span = 'month' | 'quarter' | 'year';
export default function Reports() {
  const { repo, today, prefs, toast } = useApp();
  const t = useTheme();
  const { submit, busy } = useSubmit();
  const [span, setSpan] = useState<Span>('month');
  const [end, setEnd] = useState(monthStart(today));
  const [kind, setKind] = useState<'expense' | 'income'>('expense');
  const months = { month: 1, quarter: 3, year: 12 }[span];
  const from = addMonths(end, 1 - months);
  const live = end === monthStart(today);
  const to = live ? today : monthEnd(end);
  const hidden = prefs.hide === '1';
  // Compare like with like: the same number of days, shifted back by the same number of months.
  const prevFrom = addMonths(from, -months);
  const prevLast = addDays(from, -1);
  const prevTo = live ? [addDays(prevFrom, diffDays(from, to)), prevLast].sort()[0] : prevLast;
  const q = useQuery(async (r) => {
    const start = [prevFrom, addMonths(end, -5)].sort()[0];
    const [rows, cats, first] = await Promise.all([r.daily(start, to), r.categories(true), r.transactions({ limit: 1 })]);
    const marks = Array.from({ length: 12 }, (_, i) => { const m = monthEnd(addMonths(end, i - 11)); return m > today ? today : m; });
    const net = await Promise.all(marks.map(async (date) => ({ date, value: sum((await r.accountsWithBase(date)).map((a) => a.baseBalance)) })));
    return { rows, cats, any: first.length > 0, net, first: (await r.firstDay()) };
  }, [end, span, today]);
  const label = span === 'month' ? monthYear(end) : `${monthName(from, true)} ${from.slice(0, 4)} to ${monthName(end, true)} ${end.slice(0, 4)}`;
  const exportCsv = () => submit(async () => shareText(`chirp-${from}-to-${to}.csv`, 'text/csv', toCsv(await repo.transactions({ from, to }), repo.base)), () => toast({ message: 'Statement ready' }));
  return (
    <Screen back title="Reports" actions={<IconButton icon="share-outline" label="Export as CSV" disabled={busy} onPress={exportCsv} />}>
      <View style={{ gap: 8 }}>
        <Segmented label="Report length" value={span} onChange={setSpan} options={[{ value: 'month', label: 'Month' }, { value: 'quarter', label: '3 months' }, { value: 'year', label: '12 months' }]} />
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <IconButton icon="chevron-back" label="Earlier" onPress={() => setEnd(addMonths(end, -months))} /><T v="heading">{label}</T>
          <IconButton icon="chevron-forward" label="Later" disabled={live} onPress={() => { const n = addMonths(end, months); setEnd(n > monthStart(today) ? monthStart(today) : n); }} />
        </View>
      </View>
      <Async q={q}>{(d) => {
        if (!d.any) return <Empty icon="bar-chart-outline" pose="look" title="Nothing to report yet" body="Log a few entries and your trends appear here." action="Add an entry" onAction={() => router.push('/entry')} />;
        const rows = inRange(d.rows, from, to);
        const now = totals(rows);
        const prev = totals(inRange(d.rows, prevFrom, prevTo));
        const cats = new Map(d.cats.map((c) => [c.id, c]));
        const parent = (id: string) => cats.get(id)?.parentId ?? null;
        const slices = byCategory(rows, kind, parent);
        const before = new Map(byCategory(inRange(d.rows, prevFrom, prevTo), kind, parent).map((s) => [s.id, s.total]));
        const name = (id: string | null) => cats.get(id ?? '')?.name ?? 'Uncategorized';
        const tint = (id: string | null) => (id ? slot(t, cats.get(id)?.color) : t.other);
        const donut = slices.slice(0, 7).map((s) => ({ key: String(s.id), label: name(s.id), value: s.total, share: s.share, color: tint(s.id) }));
        const tail = slices.slice(7);
        if (tail.length) donut.push({ key: 'rest', label: 'Everything else', value: sum(tail.map((s) => s.total)), share: sum(tail.map((s) => s.share)), color: t.other });
        const days = diffDays(from, to) + 1;
        const bars = span === 'month' ? dailySeries(rows, from, to).map((x) => ({ key: x.date, label: String(Number(x.date.slice(8))), full: shortDate(x.date), value: x.total })) : monthlySeries(rows, end, months).map((m) => ({ key: m.month, label: monthName(m.month, true).slice(0, span === 'year' ? 1 : 3), full: monthYear(m.month), value: m.expense }));
        const delta = (a: number, b: number, goodUp: boolean) => { const c = change(a, b); return c === null ? <T v="tiny" tone="ink3">No earlier data</T> : <T v="tiny" tone={c === 0 ? 'ink3' : (c > 0) === goodUp ? 'positive' : 'negative'}>{c > 0 ? 'Up' : c < 0 ? 'Down' : 'No change'}{c ? ` ${Math.abs(c)}%` : ''}</T>; };
        const net = d.net.filter((p) => d.first && p.date >= d.first);
        return (
          <>
            <Card style={{ gap: 14 }}>
              <View style={{ flexDirection: 'row', gap: 12 }}>
                <View style={{ flex: 1 }}><T v="small" tone="ink3">Income</T><Money value={now.income} code={repo.base} v="heading" trim hidden={hidden} />{delta(now.income, prev.income, true)}</View>
                <View style={{ flex: 1 }}><T v="small" tone="ink3">Spending</T><Money value={now.expense} code={repo.base} v="heading" trim hidden={hidden} />{delta(now.expense, prev.expense, false)}</View>
                <View style={{ flex: 1 }}><T v="small" tone="ink3">Kept</T><Money value={now.net} code={repo.base} v="heading" trim tone={now.net < 0 ? 'negative' : 'positive'} hidden={hidden} /><T v="tiny" tone="ink3">{now.income > 0 && now.net > 0 ? `${percentOf(now.net, now.income)}% of income` : `${now.count} ${now.count === 1 ? 'entry' : 'entries'}`}</T></View>
              </View>
              <T v="small" tone="ink3">Compared with {shortDate(prevFrom)} to {shortDate(prevTo)}.</T>
            </Card>
            {hidden ? <Card><T tone="ink2">Charts are hidden with your amounts. Show amounts from Home or Accounts to see them.</T></Card> : (
              <>
                <Section title={span === 'month' ? 'Spending by day' : 'Spending by month'}>
                  <Card style={{ gap: 10 }}><BarChart key={from + span} bars={bars} code={repo.base} every={span === 'month' ? 5 : 1} /><View style={{ flexDirection: 'row', gap: 5 }}><T v="small" tone="ink2">Average per day</T><Money v="small" value={Number(divRound(BigInt(now.expense), BigInt(days)))} code={repo.base} /></View></Card>
                </Section>
                <Section title="By category">
                  <Card style={{ gap: 16 }}>
                    <Segmented label="Category type" value={kind} onChange={setKind} options={[{ value: 'expense', label: 'Spending' }, { value: 'income', label: 'Income' }]} />
                    {slices.length ? <>
                      {kind === 'expense' && <View style={{ alignItems: 'center' }}><Donut slices={donut} code={repo.base} total={now.expense} size={176} /></View>}
                      {slices.map((s) => {
                        const c = change(s.total, before.get(s.id) ?? 0);
                        const body = <View style={{ gap: 6 }}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><Badge icon={cats.get(s.id ?? '')?.icon ?? 'help'} color={tint(s.id)} size={34} /><View style={{ flex: 1 }}><T lines={1}>{name(s.id)}</T><T v="tiny" tone="ink3">{s.share}%{c === null ? '' : c === 0 ? ', same as before' : `, ${c > 0 ? 'up' : 'down'} ${Math.abs(c)}%`}</T></View><Money value={s.total} code={repo.base} trim /></View><Progress percent={s.share} color={tint(s.id)} label={`${name(s.id)} ${s.share}%`} height={6} /></View>;
                        return s.id && span === 'month' ? <Tap key={s.id} label={`See ${name(s.id)} entries`} onPress={() => router.navigate({ pathname: '/activity', params: { categoryId: s.id!, month: end } })}>{body}</Tap> : <View key={String(s.id)}>{body}</View>;
                      })}
                    </> : <T tone="ink2">Nothing in this period.</T>}
                  </Card>
                </Section>
                <Section title="Income and spending"><Card><FlowBars key={end} months={monthlySeries(d.rows, end, 6)} code={repo.base} /></Card></Section>
                <Section title="Net worth"><Card style={{ gap: 8 }}><LineChart points={net} code={repo.base} label="Net worth by month" /><T v="small" tone="ink3">Other currencies use today’s saved rates.</T></Card></Section>
              </>
            )}
            <Button kind="soft" icon="download-outline" title="Export this period as CSV" busy={busy} onPress={exportCsv} />
          </>
        );
      }}</Async>
    </Screen>
  );
}
