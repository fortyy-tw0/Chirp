import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { addMonths } from '../core/dates';
import { currency, parseAmount, toDecimal } from '../core/money';
import type { Frequency } from '../core/recurrence';
import type { Account, Category, Rule } from '../db/types';
import { readAmount, symbolOf, useApp, useQuery, useSubmit } from '../state/app';
import { AmountField, Async, Button, Chip, Confirm, DateField, Field, FieldShell, goBack, Screen, Segmented, Select, T, Toggle } from '../ui/kit';
import { accountOptions, categoryOptions } from '../ui/shared';
import { useTheme } from '../ui/theme';

const FREQ: { value: Frequency; label: string; unit: string }[] = [{ value: 'daily', label: 'Days', unit: 'days' }, { value: 'weekly', label: 'Weeks', unit: 'weeks' }, { value: 'monthly', label: 'Months', unit: 'months' }, { value: 'yearly', label: 'Years', unit: 'years' }];
export default function PlannedEdit() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const q = useQuery(async (r) => ({ rule: (await r.rules()).find((x) => x.id === id) ?? null, accounts: await r.accounts(), cats: await r.categories() }), [id]);
  return <Screen close title={id ? 'Edit planned item' : 'New planned item'}><Async q={q}>{(d) => !d.accounts.length ? <T>Add an account first.</T> : id && !d.rule ? <T>This item was stopped.</T> : <Form {...d} />}</Async></Screen>;
}
function Form({ rule: r, accounts, cats }: { rule: Rule | null; accounts: Account[]; cats: Category[] }) {
  const { repo, today, toast } = useApp();
  const t = useTheme();
  const { errors, submit, busy } = useSubmit();
  const [kind, setKind] = useState<Rule['kind']>(r?.kind ?? 'bill');
  const [name, setName] = useState(r?.name ?? '');
  const [accountId, setAccount] = useState(r?.accountId ?? accounts[0].id);
  const code = accounts.find((a) => a.id === accountId)!.currency;
  const [amount, setAmount] = useState(r ? toDecimal(r.amount, currency(r.currency).exponent) : '');
  const [categoryId, setCategory] = useState<string | null>(r?.categoryId ?? null);
  const [frequency, setFrequency] = useState<Frequency>(r?.frequency ?? 'monthly');
  const [every, setEvery] = useState(String(r?.interval ?? 1));
  const [anchor, setAnchor] = useState(r?.anchor ?? today);
  const [endDate, setEnd] = useState<string | null>(r?.endDate ?? null);
  const [autoPost, setAuto] = useState(!!r?.autoPost);
  const [confirm, setConfirm] = useState(false);
  const pool = cats.filter((c) => c.kind === (kind === 'income' ? 'income' : 'expense'));
  return (
    <>
      <Segmented label="Kind" value={kind} onChange={(k) => { if ((k === 'income') !== (kind === 'income')) setCategory(null); setKind(k); }} options={[{ value: 'bill', label: 'Bill' }, { value: 'subscription', label: 'Subscription' }, { value: 'income', label: 'Income' }]} />
      <Field label="Name" value={name} onChangeText={setName} placeholder={kind === 'income' ? 'For example, Salary' : 'For example, Internet'} error={errors.name} maxLength={60} />
      <AmountField testID="amount" symbol={symbolOf(code)} label="Amount" value={amount} onChange={setAmount} error={errors.amount} />
      <Select label={kind === 'income' ? 'Goes into' : 'Paid from'} value={accountId} onChange={setAccount} options={accountOptions(accounts, t)} error={errors.accountId} />
      <Select label="Category" value={categoryId} onChange={setCategory} options={[{ value: null, label: 'Uncategorized' }, ...categoryOptions(pool, t)]} error={errors.categoryId} />
      <DateField label={r ? 'Schedule starts' : 'First date'} value={anchor} today={today} min={r && r.anchor < today ? r.anchor : addMonths(today, -12)} onChange={(d) => setAnchor(d!)} error={errors.anchor} hint={anchor < today ? 'Past dates only set the pattern. Nothing is added for them.' : 'Dates on the 29th to 31st move to the last day of shorter months.'} />
      <FieldShell label="Repeats every" error={errors.interval}>
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-end' }}><View style={{ width: 84 }}><Field label="Number" value={every} onChangeText={(v) => setEvery(v.replace(/\D/g, ''))} inputMode="numeric" maxLength={2} /></View></View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{FREQ.map((f) => <Chip key={f.value} title={f.label} on={frequency === f.value} onPress={() => setFrequency(f.value)} />)}</View>
      </FieldShell>
      <DateField label="Ends" optional value={endDate} today={today} min={anchor} onChange={setEnd} error={errors.endDate} hint="Optional. Useful for installments with a last payment." />
      <Toggle label="Add it automatically" hint="Off: Chirp waits for you to confirm. On: it is added on the date, even if the app was closed." value={autoPost} onChange={setAuto} />
      <Button testID="save-rule" title={r ? 'Save changes' : 'Add planned item'} busy={busy} onPress={() => submit(async () => {
        const out = await repo.saveRule({ name, kind, amount: readAmount(() => parseAmount(amount, currency(code).exponent), 'amount'), accountId, categoryId, frequency, interval: Number(every || 0), anchor, endDate, autoPost }, today, r?.id);
        await repo.postAutomatic(today);
        return out;
      }, () => { toast({ message: r ? 'Planned item saved' : 'Planned item added' }); goBack(); })} />
      {r && <Button kind="danger" title="Stop this item" onPress={() => setConfirm(true)} />}
      <Confirm open={confirm} onClose={() => setConfirm(false)} title="Stop this item?" message="It will not come up again. Entries already in your activity stay." action="Stop item" onConfirm={() => submit(() => repo.stopRule(r!.id), () => { toast({ message: `${r!.name} stopped` }); goBack(); })} />
    </>
  );
}
