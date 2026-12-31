import { router, useLocalSearchParams } from 'expo-router';
import { type ReactNode, useEffect, useState } from 'react';
import { Platform, View } from 'react-native';
import { addMonths, type Day, monthEnd, monthStart, monthYear, shortDate } from '../../core/dates';
import { formatMoney, sum } from '../../core/money';
import type { Tx, TxFilter } from '../../db/types';
import { useApp, useQuery, useSubmit } from '../../state/app';
import { Async, Button, Card, Chip, DateField, Empty, Field, Icon, IconButton, type IconName, Money, MonthGrid, Row, Screen, Select, Sheet, T, Tap } from '../../ui/kit';
import { accountOptions, categoryOptions, DayHead, EntryCard, txView, useEntryMenu } from '../../ui/shared';
import { useWide } from '../../ui/Sidebar';
import { radius, useTheme } from '../../ui/theme';

const PAGE = 200;
/** Search and filters stay in view beside a long list. A panel taller than the window moves up until its end shows, then stays. */
const stay = (height: number) => ({ position: 'sticky', top: `min(40px, calc(100vh - ${Math.ceil(height) + 40}px))` });
const TYPES = [[undefined, 'All'], ['expense', 'Expenses'], ['income', 'Income'], ['transfer', 'Transfers'], ['debt', 'Debt payments']] as const;
type Range = { from: Day | null; to: Day | null };
const whole = (d: Day): Range => ({ from: monthStart(d), to: monthEnd(d) });
const ALL: Range = { from: null, to: null };
const rangeName = ({ from, to }: Range) => !from && !to ? 'All time' : from && from === monthStart(from) && to === monthEnd(from) ? monthYear(from) : from && to ? (from === to ? shortDate(from) : `${shortDate(from)} to ${shortDate(to)}`) : from ? `Since ${shortDate(from)}` : `Until ${shortDate(to!)}`;

export default function Activity() {
  const { repo, today, prefs, toast } = useApp();
  const t = useTheme();
  const wide = useWide();
  const params = useLocalSearchParams<{ categoryId?: string; month?: string; type?: 'income' }>();
  const [range, setRange] = useState<Range>(whole(today));
  const [search, setSearch] = useState('');
  const [type, setType] = useState<TxFilter['type']>();
  const [accountId, setAccount] = useState<string | null>(null);
  const [categoryId, setCategory] = useState<string | null>(null);
  const [open, setOpen] = useState<'filters' | 'calendar' | 'deleted' | null>(null);
  const [limit, setLimit] = useState(PAGE);
  const [side, setSide] = useState(0);
  const [closed, setClosed] = useState<Day[]>([]);
  const [picked, setPicked] = useState<string[] | null>(null);
  const { submit, busy } = useSubmit();
  const menu = useEntryMenu(accountId ?? undefined);
  useEffect(() => { if (params.categoryId) { setCategory(params.categoryId); if (params.month) setRange(whole(params.month)); } }, [params.categoryId, params.month]);
  useEffect(() => { if (params.type) { setType(params.type); setRange(ALL); } }, [params.type]);
  const hidden = prefs.hide === '1';
  const searching = search.trim().length > 0;
  // Searching looks through everything, because people rarely remember the month.
  const filter: TxFilter = { ...(!searching && { from: range.from ?? undefined, to: range.to ?? undefined }), search, type, accountId: accountId ?? undefined, categoryId: categoryId ?? undefined };
  // What is selected must always be what is on the page.
  useEffect(() => setPicked(null), [range, search, type, accountId, categoryId]);
  const q = useQuery(async (r) => ({ list: await r.transactions({ ...filter, limit: limit + 1 }), totals: await r.txTotals(filter), accounts: await r.accounts(), cats: await r.categories() }), [range, search, type, accountId, categoryId, limit]);
  const filters = Number(!!type) + Number(!!accountId) + Number(!!categoryId);
  const pickType = (v: TxFilter['type']) => { setType(v); router.setParams({ type: undefined }); };
  const clear = () => { setSearch(''); setType(undefined); setAccount(null); setCategory(null); router.setParams({ categoryId: undefined, month: undefined, type: undefined }); };
  const base = range.from ?? range.to ?? today;
  const shown = (q.data?.list ?? []).slice(0, limit);
  const plural = (n: number, one: string, many = one + 's') => `${n} ${n === 1 ? one : many}`;

  const searchBox = <Field quiet label="Search" value={search} onChangeText={setSearch} placeholder="Search history" returnKeyType="search" autoCorrect={false} />;
  const stepper = (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', opacity: searching ? 0 : 1 }} pointerEvents={searching ? 'none' : 'auto'}>
      <IconButton icon="chevron-back" label="Previous month" disabled={!range.from && !range.to} onPress={() => setRange(whole(addMonths(monthStart(base), -1)))} />
      <Button kind="ghost" title={rangeName(range)} onPress={() => setRange(range.from || range.to ? ALL : whole(today))} />
      <IconButton icon="chevron-forward" label="Next month" disabled={(!range.from && !range.to) || base >= monthStart(today)} onPress={() => setRange(whole(addMonths(monthStart(base), 1)))} />
    </View>
  );
  const actions: [string, IconName, () => void][] = [
    ['Calendar', 'calendar', () => setOpen('calendar')],
    [picked ? 'Stop selecting' : 'Select items', 'checkmark-circle', () => setPicked(picked ? null : [])],
    ['Recently deleted', 'trash', () => setOpen('deleted')],
  ];
  const count = (ty: string) => sum((q.data?.totals ?? []).filter((x) => x.type.startsWith(ty)).map((x) => x.count));
  const total = (ty: string) => sum((q.data?.totals ?? []).filter((x) => x.type === ty).map((x) => x.total));
  const counts = [[count('expense'), 'expense'], [count('income'), 'income'], [count('transfer'), 'transfer'], [count('debt'), 'debt payment']].filter(([n]) => n).map(([n, l]) => plural(n as number, l as string)).join(' • ');
  const part = (label: string, children: ReactNode) => <View style={{ gap: 8 }}><T v="label" tone="ink3">{label}</T>{children}</View>;
  const chips = (label: string, children: ReactNode) => <View accessibilityRole="radiogroup" accessibilityLabel={label} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{children}</View>;
  const panel = (
    <>
      {part('Date range', searching ? <T v="small" tone="ink3">Searching looks through every date.</T> : (
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <View style={{ flex: 1 }}><DateField tile="Any date" optional label="Start" value={range.from} max={range.to ?? undefined} today={today} onChange={(from) => setRange({ ...range, from })} /></View>
          <View style={{ flex: 1 }}><DateField tile="Any date" optional label="End" value={range.to} min={range.from ?? undefined} today={today} onChange={(to) => setRange({ ...range, to })} /></View>
        </View>
      ))}
      {part('Type', chips('Type', TYPES.map(([v, l]) => <Chip key={l} title={l} on={type === v} onPress={() => pickType(v)} />)))}
      {part('Account', chips('Account', (q.data?.accounts ?? []).map((a) => <Chip key={a.id} title={a.name} on={accountId === a.id} onPress={() => setAccount(accountId === a.id ? null : a.id)} />)))}
      <Select label="Category" value={categoryId} onChange={setCategory} options={[{ value: null, label: 'All categories', icon: 'grid' }, ...categoryOptions(q.data?.cats ?? [], t)]} />
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {([['Money in', total('income'), true], ['Expenses', -total('expense'), false]] as const).map(([l, v, up]) => <View key={l} style={{ flex: 1, minWidth: 0, gap: 2, padding: 13, borderRadius: radius.md, backgroundColor: wide ? t.sunken : t.surface }}><T v="tiny" tone="ink3">{l}</T><Money value={v} code={repo.base} sign={v !== 0} v="heading" tone={up ? 'positive' : 'negative'} hidden={hidden} /></View>)}
      </View>
      {!!counts && <T v="small" tone="ink3">{counts}</T>}
    </>
  );

  const body = (
    <Async q={q}>{({ list }) => {
      const days: [Day, Tx[]][] = [];
      for (const x of shown) { if (days[days.length - 1]?.[0] === x.localDate) days[days.length - 1][1].push(x); else days.push([x.localDate, [x]]); }
      const of = (l: Tx[], ty: string) => sum(l.filter((x) => x.type === ty).map((x) => x.base));
      if (!list.length) return searching || filters ? <Empty icon="search-outline" pose="look" title="No matches" body="Try fewer words or clear the filters." action="Clear filters" onAction={clear} /> : <Empty icon="receipt-outline" pose="write" title="Nothing here yet" body={range.from || range.to ? `No entries in ${rangeName(range)}.` : 'Entries you add will show up here.'} action="Add an entry" onAction={() => router.push('/entry')} />;
      return (
        <View style={{ gap: 26 }}>
          {days.map(([day, l]) => {
            const shut = closed.includes(day);
            return (
              <View key={day} style={{ gap: 12 }}>
                <DayHead day={day} today={today} out={of(l, 'expense')} into={of(l, 'income')} code={repo.base} shut={shut} onToggle={() => setClosed(shut ? closed.filter((x) => x !== day) : [...closed, day])} hidden={hidden} />
                {!shut && l.map((x) => <EntryCard key={x.id} x={x} hidden={hidden} accountId={accountId ?? undefined} onMenu={() => menu.open(x)}
                  picked={picked?.includes(x.id)} onPick={picked ? () => setPicked(picked.includes(x.id) ? picked.filter((i) => i !== x.id) : [...picked, x.id]) : undefined} />)}
              </View>
            );
          })}
          {list.length > limit && <Button kind="soft" title="Show more" onPress={() => setLimit(limit + PAGE)} />}
        </View>
      );
    }}</Async>
  );
  const remove = (ids: string[]) => void submit(() => repo.deleteMany(ids).catch((e: Error) => { throw new Error(e.message); }), () => { setPicked(null); toast({ message: `${plural(ids.length, 'entry', 'entries')} deleted`, undo: async () => { for (const id of ids) await repo.restoreTx(id); } }); });

  return (
    <Screen title="Activity" actions={wide ? stepper : <IconButton soft icon={filters ? 'funnel' : 'funnel-outline'} label={filters ? `Filters, ${filters} on` : 'Filters'} onPress={() => setOpen('filters')} />}
      floating={picked && (
        <View style={{ width: '100%', marginBottom: wide ? 0 : 76, flexDirection: 'row', alignItems: 'center', gap: 4, paddingLeft: 18, paddingRight: 8, paddingVertical: 8, borderRadius: radius.lg, backgroundColor: t.sunken, borderWidth: 1, borderColor: t.line, boxShadow: '0 6px 18px rgba(0,0,0,0.25)' }}>
          <T v="heading" style={{ flex: 1 }}>{picked.length} selected</T>
          <Button kind="ghost" title={picked.length === shown.length ? 'Clear' : 'All'} onPress={() => setPicked(picked.length === shown.length ? [] : shown.map((x) => x.id))} />
          <IconButton icon="trash-outline" color={t.negative} label="Delete selected" disabled={!picked.length || busy} onPress={() => remove(picked)} />
          <IconButton icon="close" label="Cancel selection" onPress={() => setPicked(null)} />
        </View>
      )}>
      {wide ? (
        <View style={{ flexDirection: 'row', gap: 24, alignItems: 'flex-start' }}>
          <View style={{ flex: 1, minWidth: 0, gap: 20 }}>{body}</View>
          <View testID="activity-side" onLayout={(e) => setSide(e.nativeEvent.layout.height)} style={[{ width: 320, gap: 16 }, Platform.OS === 'web' && (stay(side) as object)]}>
            {searchBox}
            <Card style={{ padding: 8, gap: 8 }}>{actions.map(([l, icon, go], i) => <Tap key={l} label={l} onPress={go} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48, paddingHorizontal: 14, borderRadius: radius.md, backgroundColor: t.sunken }}><Icon name={icon} size={18} color={t.mark} /><T v="heading" style={{ flex: 1 }}>{l}</T>{i !== 1 && <Icon name="chevron-forward" size={15} color={t.ink3} />}</Tap>)}</Card>
            <Card style={{ gap: 16 }}><View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 24 }}><T v="heading" style={{ flex: 1 }}>Filters</T>{filters > 0 && <Tap label="Clear filters" onPress={clear}><T v="label" tone="primary">Clear</T></Tap>}</View>{panel}</Card>
          </View>
        </View>
      ) : (
        <>
          <View style={{ gap: 10 }}>
            {searchBox}
            <View style={{ flexDirection: 'row', gap: 8 }}>{actions.map(([l, icon, go], i) => <Tap key={l} label={l} onPress={go} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, minHeight: 44, borderRadius: radius.md, backgroundColor: i === 1 && picked ? t.primarySoft : t.surface }}><Icon name={icon} size={15} color={t.mark} /><T v="label" lines={1}>{['Calendar', 'Select', 'Deleted'][i]}</T></Tap>)}</View>
            {!searching && stepper}
            {filters > 0 && <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 4 }}><T v="small" tone="ink2" style={{ flex: 1 }}>Showing {[type && TYPES.find(([v]) => v === type)![1], q.data?.accounts.find((a) => a.id === accountId)?.name, q.data?.cats.find((c) => c.id === categoryId)?.name].filter(Boolean).join(' • ')}</T><Tap label="Clear filters" onPress={clear} style={{ minHeight: 32, justifyContent: 'center' }}><T v="label" tone="primary">Clear</T></Tap></View>}
          </View>
          {body}
        </>
      )}
      {menu.sheet}
      <Sheet open={open === 'filters' && !wide} onClose={() => setOpen(null)} title="Filters">
        {panel}
        <Button title="Show results" onPress={() => setOpen(null)} />
        {filters > 0 && <Button kind="ghost" title="Clear filters" onPress={() => { clear(); setOpen(null); }} />}
      </Sheet>
      <Sheet open={open === 'calendar'} onClose={() => setOpen(null)} title="Calendar" about="Tap a day to see its entries.">
        {open === 'calendar' && <Calendar start={monthStart(base)} value={range.from === range.to ? range.from : null} onPick={(d) => { setSearch(''); setRange({ from: d, to: d }); setOpen(null); }} />}
      </Sheet>
      <Sheet open={open === 'deleted'} onClose={() => setOpen(null)} title="Recently deleted" about="Entries you deleted in the last 30 days.">
        {open === 'deleted' && <Deleted />}
      </Sheet>
    </Screen>
  );
}

function Calendar({ start, value, onPick }: { start: Day; value: Day | null; onPick: (d: Day) => void }) {
  const { repo, today, prefs } = useApp();
  const t = useTheme();
  const [month, setMonth] = useState(start);
  const q = useQuery((r) => r.daily(month, monthEnd(month)), [month]);
  const of = (type: string, d?: Day) => sum((q.data ?? []).filter((x) => x.type === type && (!d || x.date === d)).map((x) => x.total));
  const m = (v: number) => prefs.hide === '1' ? 'hidden' : formatMoney(v, repo.base);
  const dot = (color: string) => <View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: color }} />;
  const say = (d: Day) => { const out = of('expense', d), into = of('income', d); return `${out ? `, spent ${m(out)}` : ''}${into ? `, received ${m(into)}` : ''}`; };
  return (
    <>
      <MonthGrid month={month} onMonth={setMonth} value={value} onPick={onPick} today={today} say={say}
        mark={(d) => <View style={{ flexDirection: 'row', gap: 3, height: 5, marginTop: 3 }}>{of('expense', d) > 0 && dot(d === value ? t.onAccent : t.negative)}{of('income', d) > 0 && dot(d === value ? t.onAccent : t.positive)}</View>} />
      <View style={{ flexDirection: 'row', gap: 10 }}>
        {([['Money in', of('income'), t.positive], ['Expenses', -of('expense'), t.negative]] as const).map(([l, v, c]) => <View key={l} style={{ flex: 1, gap: 2, padding: 14, borderRadius: radius.md, backgroundColor: t.surface }}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>{dot(c)}<T v="tiny" tone="ink3">{l}</T></View><Money value={v} code={repo.base} sign={v !== 0} v="heading" hidden={prefs.hide === '1'} /></View>)}
      </View>
    </>
  );
}

function Deleted() {
  const { repo, prefs, toast } = useApp();
  const { submit, busy } = useSubmit();
  const q = useQuery((r) => r.deletedTxs());
  const back = (x: Tx) => void submit(() => repo.restoreTx(x.id).catch((e: Error) => { throw new Error(e.message); }), () => toast({ message: 'Entry restored' }));
  return (
    <Async q={q}>{(list) => !list.length ? <Empty icon="trash-outline" title="Nothing here" body="Deleted entries wait here for 30 days in case you change your mind." /> : (
      <Card pad={false}>{list.map((x, i) => {
        const v = txView(x);
        return <Row key={x.id} first={i === 0} title={v.title} subtitle={`${prefs.hide === '1' ? '••••' : formatMoney(v.amount, v.code)} • ${shortDate(x.localDate)} • ${v.where}`} right={<Button kind="soft" title="Restore" disabled={busy} onPress={() => back(x)} />} />;
      })}</Card>
    )}</Async>
  );
}
