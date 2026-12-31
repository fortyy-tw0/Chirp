import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { addMonths, type Day, monthEnd, monthStart, monthYear, relativeDay } from '../../core/dates';
import { sum } from '../../core/money';
import type { Tx, TxFilter } from '../../db/types';
import { useApp, useQuery } from '../../state/app';
import { Async, Button, Chip, Empty, Field, IconButton, Money, Screen, Select, Sheet, T } from '../../ui/kit';
import { accountOptions, categoryOptions, EntryCard, useEntryMenu } from '../../ui/shared';
import { useTheme } from '../../ui/theme';

const PAGE = 200;
export default function Activity() {
  const { repo, today, prefs } = useApp();
  const t = useTheme();
  const params = useLocalSearchParams<{ categoryId?: string; month?: string; type?: 'income' }>();
  const [month, setMonth] = useState<Day | null>(monthStart(today));
  const [search, setSearch] = useState('');
  const [type, setType] = useState<TxFilter['type']>();
  const [accountId, setAccount] = useState<string | null>(null);
  const [categoryId, setCategory] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [limit, setLimit] = useState(PAGE);
  useEffect(() => { if (params.categoryId) { setCategory(params.categoryId); if (params.month) setMonth(params.month); } }, [params.categoryId, params.month]);
  useEffect(() => { if (params.type) { setType(params.type); setMonth(null); } }, [params.type]);
  const hidden = prefs.hide === '1';
  const menu = useEntryMenu(accountId ?? undefined);
  const searching = search.trim().length > 0;
  const q = useQuery(async (r) => ({
    // Searching looks through everything, because people rarely remember the month.
    list: await r.transactions({ ...(searching || !month ? {} : { from: month, to: monthEnd(month) }), search, type, accountId: accountId ?? undefined, categoryId: categoryId ?? undefined, limit: limit + 1 }),
    accounts: await r.accounts(), cats: await r.categories(),
  }), [month, search, type, accountId, categoryId, limit]);
  const filters = Number(!!accountId) + Number(!!categoryId);
  const clear = () => { setSearch(''); setType(undefined); setAccount(null); setCategory(null); router.setParams({ categoryId: undefined, month: undefined, type: undefined }); };
  return (
    <Screen title="Activity" actions={<IconButton soft icon={filters ? 'funnel' : 'funnel-outline'} label={filters ? `Filters, ${filters} on` : 'Filters'} onPress={() => setOpen(true)} />}>
      <View style={{ gap: 12 }}>
        <Field quiet label="Search" value={search} onChangeText={setSearch} placeholder="Search note, category or account" returnKeyType="search" autoCorrect={false} />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {([[undefined, 'All'], ['expense', 'Expenses'], ['income', 'Income'], ['transfer', 'Transfers'], ['debt', 'Debt payments']] as const).map(([v, l]) => <Chip key={l} title={l} on={type === v} onPress={() => { setType(v); router.setParams({ type: undefined }); }} />)}
        </View>
        {!searching && (
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <IconButton icon="chevron-back" label="Previous month" disabled={!month} onPress={() => month && setMonth(addMonths(month, -1))} />
            <Button kind="ghost" title={month ? monthYear(month) : 'All time'} onPress={() => setMonth(month ? null : monthStart(today))} />
            <IconButton icon="chevron-forward" label="Next month" disabled={!month || month >= monthStart(today)} onPress={() => month && setMonth(addMonths(month, 1))} />
          </View>
        )}
      </View>
      <Async q={q}>{({ list }) => {
        const shown = list.slice(0, limit);
        const days: [Day, Tx[]][] = [];
        for (const x of shown) { if (days[days.length - 1]?.[0] === x.localDate) days[days.length - 1][1].push(x); else days.push([x.localDate, [x]]); }
        const total = (l: Tx[], ty: string) => sum(l.filter((x) => x.type === ty).map((x) => x.base));
        if (!list.length) return searching || type || filters ? <Empty icon="search-outline" pose="look" title="No matches" body="Try fewer words or clear the filters." action="Clear filters" onAction={clear} /> : <Empty icon="receipt-outline" pose="write" title="Nothing here yet" body={month ? `No entries in ${monthYear(month)}.` : 'Entries you add will show up here.'} action="Add an entry" onAction={() => router.push('/entry')} />;
        return (
          <View style={{ gap: 20 }}>
            {days.map(([day, l]) => (
              <View key={day} style={{ gap: 8 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <T v="heading" accessibilityRole="header" style={{ flex: 1 }}>{relativeDay(day, today)}</T>
                  {total(l, 'income') > 0 && <Money value={total(l, 'income')} code={repo.base} sign trim v="small" tone="positive" hidden={hidden} />}
                  {total(l, 'expense') > 0 && <Money value={-total(l, 'expense')} code={repo.base} trim v="small" tone="ink2" hidden={hidden} />}
                </View>
                {l.map((x) => <EntryCard key={x.id} x={x} hidden={hidden} accountId={accountId ?? undefined} onMenu={() => menu.open(x)} />)}
              </View>
            ))}
            {list.length > limit && <Button kind="soft" title="Show more" onPress={() => setLimit(limit + PAGE)} />}
          </View>
        );
      }}</Async>
      {menu.sheet}
      <Sheet open={open} onClose={() => setOpen(false)} title="Filters">
        <Select label="Account" value={accountId} onChange={setAccount} options={[{ value: null, label: 'Any account' }, ...accountOptions(q.data?.accounts ?? [], t)]} />
        <Select label="Category" value={categoryId} onChange={setCategory} options={[{ value: null, label: 'Any category' }, ...categoryOptions(q.data?.cats ?? [], t)]} />
        <Button title="Show results" onPress={() => setOpen(false)} />
        {filters > 0 && <Button kind="ghost" title="Clear filters" onPress={() => { clear(); setOpen(false); }} />}
      </Sheet>
    </Screen>
  );
}
