import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { type Day, shortDate } from '../core/dates';
import { currency, parseAmount, percentOf, sum, toDecimal } from '../core/money';
import type { Debt } from '../db/types';
import { readAmount, symbolOf, useApp, useQuery, useSubmit } from '../state/app';
import { AmountField, Async, Button, Card, DateField, dueLabel, Empty, Field, IconButton, Money, Progress, Row, Screen, Segmented, Select, Sheet, T } from '../ui/kit';
import { accountOptions } from '../ui/shared';
import { radius, useTheme } from '../ui/theme';

export default function Debts() {
  const { repo, today, prefs } = useApp();
  const t = useTheme();
  const hidden = prefs.hide === '1';
  const [dir, setDir] = useState<Debt['direction']>(useLocalSearchParams<{ dir?: string }>().dir === 'owed_to_me' ? 'owed_to_me' : 'i_owe');
  const [edit, setEdit] = useState<Debt | 'new' | null>(null);
  const [pay, setPay] = useState<string | null>(null);
  const q = useQuery((r) => r.debts());
  const paying = q.data?.find((d) => d.id === pay);
  const owe = dir === 'i_owe';
  return (
    <Screen back title="Debts" actions={<IconButton icon="add" label="New debt" onPress={() => setEdit('new')} />}>
      <Segmented label="Direction" value={dir} onChange={setDir} options={[{ value: 'i_owe', label: 'I owe' }, { value: 'owed_to_me', label: 'Owed to me' }]} />
      <Async q={q}>{(all) => {
        const list = all.filter((d) => d.direction === dir);
        if (!list.length) return <Empty icon="people-outline" pose="content" title={owe ? 'You owe nothing here' : 'Nobody owes you'} body={owe ? 'Track money you borrowed and each repayment.' : 'Lent someone money? Note it here so it is not forgotten.'} action={owe ? 'Add what I owe' : 'Add what I lent'} onAction={() => setEdit('new')} />;
        return (
          <>
            <View style={{ backgroundColor: t.surface, borderRadius: radius.xl, padding: 20 }}><T v="small" tone="ink3">{owe ? 'Left to pay' : 'Left to collect'}</T><Money value={sum(list.map((d) => d.principal - d.paid))} code={repo.base} v="hero" tone="ink" trim hidden={hidden} /><T v="small" tone="ink3">Kept apart from net worth and spending.</T></View>
            {list.map((d) => {
              const left = d.principal - d.paid;
              const late = !!d.dueDate && d.dueDate < today && left > 0;
              return (
                <Card key={d.id} style={{ gap: 12 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center' }}><View style={{ flex: 1 }}><T v="heading">{d.person}</T>{!!d.note && <T v="small" tone="ink2">{d.note}</T>}<T v="small" tone={late ? 'negative' : 'ink3'}>{left === 0 ? 'Settled' : d.dueDate ? dueLabel(d.dueDate, today).replace('In', 'Due in') : 'No due date'}</T></View><View style={{ maxWidth: 140 }}><Money value={left} code={repo.base} v="title" trim tone={left ? 'ink' : 'positive'} hidden={hidden} /></View><IconButton icon="create-outline" label={`Edit ${d.person}`} onPress={() => setEdit(d)} /></View>
                  <Progress percent={percentOf(d.paid, d.principal)} color={t.mark} label={`${percentOf(d.paid, d.principal)}% paid`} />
                  <Button kind="soft" title={left === 0 ? 'See payments' : owe ? 'Record a payment' : 'Record what they paid'} onPress={() => setPay(d.id)} />
                </Card>
              );
            })}
          </>
        );
      }}</Async>
      <Sheet open={!!edit} onClose={() => setEdit(null)} title={edit === 'new' ? 'New debt' : 'Edit debt'}>{edit && <DebtForm d={edit === 'new' ? null : edit} dir={dir} done={() => setEdit(null)} />}</Sheet>
      <Sheet open={!!paying} onClose={() => setPay(null)} title={paying?.person ?? ''}>{paying && <PayForm d={paying} done={() => setPay(null)} />}</Sheet>
    </Screen>
  );
}
function DebtForm({ d, dir, done }: { d: Debt | null; dir: Debt['direction']; done: () => void }) {
  const { repo, today, toast } = useApp();
  const { errors, submit, busy } = useSubmit();
  const exp = currency(repo.base).exponent;
  const [direction, setDirection] = useState(d?.direction ?? dir);
  const [person, setPerson] = useState(d?.person ?? '');
  const [principal, setPrincipal] = useState(d ? toDecimal(d.principal, exp) : '');
  const [due, setDue] = useState<Day | null>(d?.dueDate ?? null);
  const [note, setNote] = useState(d?.note ?? '');
  const [confirm, setConfirm] = useState(false);
  if (confirm) return <><T tone="ink2">The record goes away. Payments that moved money stay in your activity.</T><Button kind="danger" title="Delete debt" busy={busy} onPress={() => submit(() => repo.deleteDebt(d!.id), () => { toast({ message: 'Debt deleted' }); done(); })} /><Button kind="ghost" title="Keep it" onPress={() => setConfirm(false)} /></>;
  return (
    <>
      <Segmented label="Direction" value={direction} onChange={setDirection} options={[{ value: 'i_owe', label: 'I owe' }, { value: 'owed_to_me', label: 'Owed to me' }]} />
      {errors.direction && <T v="small" tone="negative">{errors.direction}</T>}
      <Field label="Who?" value={person} onChangeText={setPerson} placeholder="Name" error={errors.person} maxLength={40} />
      <AmountField symbol={symbolOf(repo.base)} label="Full amount" value={principal} onChange={setPrincipal} error={errors.principal} />
      <DateField label="Due date" optional value={due} today={today} onChange={setDue} error={errors.dueDate} hint="Optional" />
      <Field label="Note" value={note} onChangeText={setNote} placeholder="Optional" maxLength={120} />
      <Button title={d ? 'Save changes' : 'Add debt'} busy={busy} onPress={() => submit(async () => repo.saveDebt({ direction, person, principal: readAmount(() => parseAmount(principal, exp), 'principal'), dueDate: due, note }, d?.id), () => { toast({ message: d ? 'Debt saved' : 'Debt added' }); done(); })} />
      {d && <Button kind="danger" title="Delete debt" onPress={() => setConfirm(true)} />}
    </>
  );
}
function PayForm({ d, done }: { d: Debt; done: () => void }) {
  const { repo, today, toast, prefs } = useApp();
  const t = useTheme();
  const { errors, submit, busy } = useSubmit();
  const exp = currency(repo.base).exponent;
  const left = d.principal - d.paid;
  const owe = d.direction === 'i_owe';
  const [amount, setAmount] = useState(toDecimal(left, exp));
  const [accountId, setAccount] = useState<string | null>(null);
  const [date, setDate] = useState<Day>(today);
  const q = useQuery(async (r) => ({ list: await r.debtPayments(d.id), accounts: (await r.accounts()).filter((a) => a.currency === r.base) }), [d.id]);
  return (
    <>
      {left > 0 && <>
        <AmountField testID="debt-amount" symbol={symbolOf(repo.base)} label="Amount" value={amount} onChange={setAmount} error={errors.amount} />
        <Select label={owe ? 'Paid from' : 'Goes into'} value={accountId} onChange={setAccount} options={[{ value: null, label: 'Do not change an account' }, ...accountOptions(q.data?.accounts ?? [], t)]} error={errors.accountId} hint="Choosing an account updates its balance. It never counts as spending or income." />
        <DateField label="Date" value={date} today={today} max={today} onChange={(x) => setDate(x!)} error={errors.date} />
        <Button title="Record payment" busy={busy} onPress={() => submit(async () => repo.payDebt(d.id, readAmount(() => parseAmount(amount, exp), 'amount'), date, new Date().toTimeString().slice(0, 5), accountId), () => { toast({ message: 'Payment recorded' }); done(); })} />
      </>}
      <Async q={q} rows={1}>{({ list }) => list.length ? <Card pad={false}>{list.map((p, i) => <Row key={p.id} first={i === 0} title={shortDate(p.date)} subtitle={p.accountName ?? 'No account changed'} right={<><Money value={p.amount} code={repo.base} trim hidden={prefs.hide === '1'} /><IconButton icon="trash-outline" label="Delete payment" color={t.negative} disabled={busy} onPress={() => submit(() => repo.deleteDebtPayment(p.id), () => { toast({ message: 'Payment deleted' }); done(); })} /></>} />)}</Card> : <T v="small" tone="ink3">No payments yet.</T>}</Async>
    </>
  );
}
