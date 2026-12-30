import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { addDays, addMonths, monthEnd, monthStart, weekStart } from '../core/dates';
import type { Period } from '../core/budget';
import { byCategory } from '../core/analytics';
import { currency, divRound, formatMoney, parseAmount, toDecimal } from '../core/money';
import type { Budget, Category } from '../db/types';
import { readAmount, symbolOf, useApp, useQuery, useSubmit } from '../state/app';
import { AmountField, Async, Button, Chip, Confirm, DateField, FieldShell, goBack, Screen, Select, T, Toggle } from '../ui/kit';
import { categoryOptions } from '../ui/shared';
import { useTheme } from '../ui/theme';

const PERIODS: { value: Period; label: string }[] = [{ value: 'weekly', label: 'Weekly' }, { value: 'biweekly', label: 'Every 2 weeks' }, { value: 'monthly', label: 'Monthly' }, { value: 'yearly', label: 'Yearly' }];
export default function BudgetEdit() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { today } = useApp();
  const q = useQuery(async (r) => {
    const cats = await r.categories();
    const start = addMonths(monthStart(today), -3);
    const rows = await r.daily(start, monthEnd(addMonths(monthStart(today), -1)));
    const parent = new Map(cats.map((c) => [c.id, c.parentId]));
    const avg = new Map(byCategory(rows, 'expense', (x) => parent.get(x) ?? null).map((s) => [s.id, Number(divRound(BigInt(s.total), 3n))]));
    return { budgets: await r.budgets(today), cats: cats.filter((c) => c.kind === 'expense'), avg };
  }, [id]);
  return <Screen close title={id ? 'Edit budget' : 'New budget'}><Async q={q}>{(d) => { const b = d.budgets.find((x) => x.id === id) ?? null; return id && !b ? <T>This budget was deleted.</T> : <Form b={b} {...d} />; }}</Async></Screen>;
}
function Form({ b, budgets, cats, avg }: { b: Budget | null; budgets: Budget[]; cats: Category[]; avg: Map<string | null, number> }) {
  const { repo, today, toast, prefs } = useApp();
  const t = useTheme();
  const { errors, submit, busy } = useSubmit();
  const exp = currency(repo.base).exponent;
  const free = cats.filter((c) => c.id === b?.categoryId || !budgets.some((x) => x.categoryId === c.id));
  const hasAll = budgets.some((x) => !x.categoryId && x.id !== b?.id);
  const [categoryId, setCategory] = useState<string | null>(b ? b.categoryId : hasAll ? free[0]?.id ?? null : null);
  const [limit, setLimit] = useState(b ? toDecimal(b.limit, exp) : '');
  const [period, setPeriod] = useState<Period>(b?.period ?? 'monthly');
  const [anchor, setAnchor] = useState(b?.anchor ?? monthStart(today));
  const [rollover, setRollover] = useState(b?.rollover ?? false);
  const [confirm, setConfirm] = useState(false);
  const total = [...avg.values()].reduce((x, y) => x + y, 0);
  const usual = categoryId ? avg.get(categoryId) ?? 0 : total;
  return (
    <>
      <Select label="What does it cover?" value={categoryId} onChange={setCategory} error={errors.categoryId} options={[...(hasAll ? [] : [{ value: null, label: 'All spending', icon: 'wallet', color: t.primary, detail: 'Every expense, in any category' }]), ...categoryOptions(free, t)]} />
      <AmountField testID="limit" symbol={symbolOf(repo.base)} label="Limit" value={limit} onChange={setLimit} error={errors.limit} />
      {usual > 0 && period === 'monthly' && <View style={{ flexDirection: 'row' }}><Chip icon="bulb-outline" title={`Use your 3-month average: ${prefs.hide === '1' ? '••••' : formatMoney(usual, repo.base, { trim: true })}`} onPress={() => setLimit(toDecimal(usual, exp))} /></View>}
      <FieldShell label="Resets"><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{PERIODS.map((p) => <Chip key={p.value} title={p.label} on={period === p.value} onPress={() => { setPeriod(p.value); setAnchor(p.value === 'monthly' ? monthStart(today) : p.value === 'yearly' ? `${today.slice(0, 4)}-01-01` : weekStart(today, prefs.weekStart === '0' ? 0 : 1)); }} />)}</View></FieldShell>
      <DateField label="Counts from" value={anchor} today={today} min={addMonths(today, -12)} max={addDays(today, 0)} onChange={(d) => setAnchor(d!)} error={errors.anchor} hint="Pick your payday to make each period run payday to payday." />
      <Toggle label="Carry over what is left" hint="Unspent money is added to the next period. Overspending is not." value={rollover} onChange={setRollover} />
      <Button testID="save-budget" title={b ? 'Save changes' : 'Create budget'} busy={busy} onPress={() => submit(async () => repo.saveBudget({ categoryId, limit: readAmount(() => parseAmount(limit, exp), 'limit'), period, anchor, rollover }, today, b?.id), () => { toast({ message: b ? 'Budget saved' : 'Budget created' }); goBack(); })} />
      {b && <Button kind="danger" title="Delete budget" onPress={() => setConfirm(true)} />}
      <Confirm open={confirm} onClose={() => setConfirm(false)} title="Delete this budget?" message="Your entries stay. Only the limit and its past periods go away." action="Delete budget" onConfirm={() => submit(() => repo.deleteBudget(b!.id), () => { toast({ message: 'Budget deleted' }); goBack(); })} />
    </>
  );
}
