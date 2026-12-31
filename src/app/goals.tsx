import { useState } from 'react';
import { View } from 'react-native';
import { type Day, diffDays, shortDate } from '../core/dates';
import { currency, parseAmount, percentOf, sum, toDecimal } from '../core/money';
import type { Goal } from '../db/types';
import { readAmount, symbolOf, useApp, useQuery, useSubmit } from '../state/app';
import { AmountField, Async, Button, Card, Confirm, DateField, Empty, Field, IconButton, Money, Progress, Row, Screen, Segmented, Sheet, T } from '../ui/kit';
import { slot } from '../ui/shared';
import { radius, useTheme } from '../ui/theme';
import { ColorPick } from './account-edit';

/** Months left, rounded up, so the suggested amount always gets there in time. */
const monthsLeft = (today: Day, d: Day) => Math.max(1, Math.ceil(diffDays(today, d) / 30.44));
export default function Goals() {
  const { repo, today, prefs } = useApp();
  const t = useTheme();
  const hidden = prefs.hide === '1';
  const [edit, setEdit] = useState<Goal | 'new' | null>(null);
  const [move, setMove] = useState<string | null>(null);
  const q = useQuery((r) => r.goals());
  const moving = q.data?.find((g) => g.id === move);
  return (
    <Screen back title="Goals" actions={<IconButton icon="add" label="New goal" onPress={() => setEdit('new')} />}>
      <Async q={q}>{(list) => !list.length ? <Empty icon="flag-outline" pose="run" title="No goals yet" body="Name something you are saving for and Chirp works out the monthly amount." action="Create a goal" onAction={() => setEdit('new')} /> : (
        <>
          <View style={{ backgroundColor: t.surface, borderRadius: radius.xl, padding: 20 }}><T v="small" tone="ink3">Set aside so far</T><Money value={sum(list.map((g) => g.saved))} code={repo.base} v="hero" tone="ink" trim hidden={hidden} /><T v="small" tone="ink3">Goals label money you already have. They do not move it between accounts.</T></View>
          {list.map((g) => {
            const pct = percentOf(g.saved, g.target);
            const left = Math.max(0, g.target - g.saved);
            const late = !!g.targetDate && g.targetDate < today && left > 0;
            return (
              <Card key={g.id} style={{ gap: 12 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center' }}><View style={{ flex: 1 }}><T v="heading">{g.name}</T><T v="small" tone={late ? 'warn' : 'ink3'}>{left === 0 ? 'Goal reached' : g.targetDate ? `${late ? 'Was due' : 'By'} ${shortDate(g.targetDate)}, ${g.targetDate.slice(0, 4)}` : 'No target date'}</T></View><T v="title" tone={left === 0 ? 'positive' : 'ink'}>{Math.min(100, pct)}%</T><IconButton icon="create-outline" label={`Edit ${g.name}`} onPress={() => setEdit(g)} /></View>
                <Progress percent={pct} color={slot(t, g.color)} label={`${g.name}: ${pct}%`} height={10} />
                <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}><Money value={g.saved} code={repo.base} trim hidden={hidden} /><T tone="ink3">of</T><Money value={g.target} code={repo.base} trim tone="ink3" hidden={hidden} /></View>
                {left > 0 && g.targetDate && !late && <View style={{ flexDirection: 'row', gap: 5, flexWrap: 'wrap' }}><T v="small" tone="ink2">Set aside</T><Money v="small" value={Number((BigInt(left) + BigInt(monthsLeft(today, g.targetDate)) - 1n) / BigInt(monthsLeft(today, g.targetDate)))} code={repo.base} trim hidden={hidden} /><T v="small" tone="ink2">a month to get there in time</T></View>}
                <Button kind="soft" title="Add or take out" onPress={() => setMove(g.id)} />
              </Card>
            );
          })}
        </>
      )}</Async>
      <Sheet open={!!edit} onClose={() => setEdit(null)} title={edit === 'new' ? 'New goal' : 'Edit goal'}>{edit && <GoalForm key={edit === 'new' ? 'new' : edit.id} g={edit === 'new' ? null : edit} done={() => setEdit(null)} />}</Sheet>
      <Sheet open={!!moving} onClose={() => setMove(null)} title={moving?.name ?? ''}>{moving && <MoveForm g={moving} done={() => setMove(null)} />}</Sheet>
    </Screen>
  );
}
function GoalForm({ g, done }: { g: Goal | null; done: () => void }) {
  const { repo, today, toast } = useApp();
  const t = useTheme();
  const { errors, submit, busy } = useSubmit();
  const exp = currency(repo.base).exponent;
  const [name, setName] = useState(g?.name ?? '');
  const [target, setTarget] = useState(g ? toDecimal(g.target, exp) : '');
  const [date, setDate] = useState<Day | null>(g?.targetDate ?? null);
  const [color, setColor] = useState(g?.color ?? 2);
  const [confirm, setConfirm] = useState(false);
  if (confirm) return <><T tone="ink2">The goal and its history go away. Your account balances do not change.</T><Button kind="danger" title="Delete goal" busy={busy} onPress={() => submit(() => repo.deleteGoal(g!.id), () => { toast({ message: `${g!.name} deleted` }); done(); })} /><Button kind="ghost" title="Keep it" onPress={() => setConfirm(false)} /></>;
  return (
    <>
      <Field label="What are you saving for?" value={name} onChangeText={setName} placeholder="For example, Beach trip" error={errors.name} maxLength={40} />
      <AmountField symbol={symbolOf(repo.base)} label="Target" value={target} onChange={setTarget} error={errors.target} />
      <DateField label="Target date" optional value={date} today={today} onChange={setDate} error={errors.targetDate} hint="Optional" />
      <ColorPick value={color} onChange={setColor} colors={t.series} />
      <Button title={g ? 'Save changes' : 'Create goal'} busy={busy} onPress={() => submit(async () => repo.saveGoal({ name, target: readAmount(() => parseAmount(target, exp), 'target'), targetDate: date, color }, today, g?.id), () => { toast({ message: g ? 'Goal saved' : 'Goal created' }); done(); })} />
      {g && <Button kind="danger" title="Delete goal" onPress={() => setConfirm(true)} />}
    </>
  );
}
function MoveForm({ g, done }: { g: Goal; done: () => void }) {
  const { repo, today, toast, prefs } = useApp();
  const { errors, submit, busy } = useSubmit();
  const [dir, setDir] = useState<'add' | 'take'>('add');
  const [amount, setAmount] = useState('');
  const q = useQuery((r) => r.goalEntries(g.id), [g.id]);
  return (
    <>
      <Segmented label="Direction" value={dir} onChange={setDir} options={[{ value: 'add', label: 'Add' }, { value: 'take', label: 'Take out' }]} />
      <AmountField symbol={symbolOf(repo.base)} label="Amount" value={amount} onChange={setAmount} error={errors.amount} />
      <Button title={dir === 'add' ? 'Add to goal' : 'Take out'} busy={busy} onPress={() => submit(async () => { const v = readAmount(() => parseAmount(amount, currency(repo.base).exponent), 'amount'); await repo.addToGoal(g.id, dir === 'add' ? Math.abs(v) : -Math.abs(v), today); }, () => { toast({ message: `${g.name} updated` }); done(); })} />
      <Async q={q} rows={1}>{(l) => l.length ? <Card pad={false}>{l.slice(0, 10).map((e, i) => <Row key={e.id} first={i === 0} title={e.amount > 0 ? 'Added' : 'Taken out'} subtitle={shortDate(e.date)} right={<Money value={e.amount} code={repo.base} sign trim hidden={prefs.hide === '1'} />} />)}</Card> : <T v="small" tone="ink3">Nothing added yet.</T>}</Async>
    </>
  );
}
