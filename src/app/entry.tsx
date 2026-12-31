import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Keyboard, Platform, ScrollView, View } from 'react-native';
import { evaluate, isExpression, pressKey } from '../core/calc';
import { clockAt, type Day } from '../core/dates';
import { currency, formatMoney, parseAmount, toDecimal } from '../core/money';
import { ValidationError } from '../db/repo';
import type { Tx, TxInput } from '../db/types';
import { readAmount, symbolOf, useApp, useQuery, useSubmit } from '../state/app';
import { AmountField, Async, Button, Chip, Confirm, DateField, Field, FieldShell, goBack, Icon, IconButton, Money, Screen, Segmented, Select, T, Tap } from '../ui/kit';
import { accountOptions, BudgetLine, orderCategories, slot } from '../ui/shared';
import { radius, useTheme } from '../ui/theme';

const KEYS = [['7', '8', '9', '÷'], ['4', '5', '6', '×'], ['1', '2', '3', '-'], ['.', '0', 'back', '+']];
const nowTime = () => new Date().toTimeString().slice(0, 5);
type Type = TxInput['type'];

export default function Entry() {
  const p = useLocalSearchParams<{ id?: string; type?: Type; accountId?: string }>();
  const { today, prefs } = useApp();
  const q = useQuery(async (r) => ({
    tx: p.id ? await r.tx(p.id) : null, accounts: await r.accounts(), cats: await r.categories(), archivedCats: await r.categories(true), budgets: await r.budgets(today, Number(prefs.alertAt ?? 80)),
    recent: { expense: await r.recent('expense'), income: await r.recent('income'), transfer: await r.recent('transfer') }, history: await r.noteHistory(),
  }), [p.id]);
  const title = p.id ? 'Edit entry' : 'New entry';
  if (!q.data) return <Screen close title={title}><Async q={q}>{() => null}</Async></Screen>;
  if (p.id && !q.data.tx) return <Screen close title={title}><T>This entry was deleted.</T></Screen>;
  if (!q.data.accounts.length) return <Screen close title={title}><T tone="ink2">Entries need an account. Add one first, then come back.</T><Button title="Add an account" onPress={() => router.replace('/account-edit')} /></Screen>;
  return <Form key={p.id ?? `new-${p.type ?? ''}`} d={q.data} preset={p} />;
}

function Form({ d, preset }: { d: { tx: Tx | null; accounts: Awaited<ReturnType<import('../db/repo').Repo['accounts']>>; cats: Awaited<ReturnType<import('../db/repo').Repo['categories']>>; archivedCats: Awaited<ReturnType<import('../db/repo').Repo['categories']>>; budgets: Awaited<ReturnType<import('../db/repo').Repo['budgets']>>; recent: Record<Type, Tx[]>; history: Record<string, string> }; preset: { type?: Type; accountId?: string } }) {
  const { repo, today, toast, prefs, setPref } = useApp();
  const t = useTheme();
  const { errors, setErrors, busy, submit } = useSubmit();
  const old = d.tx;
  const expOf = (id: string | null) => currency(d.accounts.find((a) => a.id === id)?.currency ?? old?.currency ?? repo.base).exponent;
  const firstAccount = [preset.accountId, prefs.lastAccount].find((id) => d.accounts.some((a) => a.id === id)) ?? d.accounts[0].id;
  const [type, setType] = useState<Type>((old?.type as Type) ?? preset.type ?? 'expense');
  const [accountId, setAccount] = useState<string>(old?.accountId ?? firstAccount);
  const [toId, setTo] = useState<string | null>(old?.toAccountId ?? null);
  const [text, setText] = useState(old ? toDecimal(old.amount, currency(old.currency).exponent).replace(/\.0+$/, '') : '');
  const [received, setReceived] = useState(old?.toAmount && old.toCurrency !== old.currency ? toDecimal(old.toAmount, currency(old.toCurrency!).exponent) : '');
  const [categoryId, setCategory] = useState<string | null>(old?.categoryId ?? null);
  const [picked, setPicked] = useState(!!old?.categoryId);
  const [note, setNote] = useState(old?.note ?? '');
  const [date, setDate] = useState<Day>(old?.localDate ?? today);
  const [time, setTime] = useState(old ? clockAt(old.occurredAt, old.tzOffsetMin) : nowTime());
  const [confirm, setConfirm] = useState(false);
  // The phone keyboard and the number pad do not fit on screen together.
  const [typing, setTyping] = useState(false);
  useEffect(() => {
    const subs = [Keyboard.addListener('keyboardDidShow', () => setTyping(true)), Keyboard.addListener('keyboardDidHide', () => setTyping(false))];
    return () => subs.forEach((x) => x.remove());
  }, []);

  const account = d.accounts.find((a) => a.id === accountId);
  const code = account?.currency ?? old?.currency ?? repo.base;
  const to = d.accounts.find((a) => a.id === toId);
  const cross = type === 'transfer' && !!to && to.currency !== code;
  const amount = useMemo(() => { try { return evaluate(text, expOf(accountId)); } catch { return null; } }, [text, accountId]);
  const cats = orderCategories(d.cats.filter((c) => c.kind === type));
  const kept = old?.categoryId && !d.cats.some((c) => c.id === old.categoryId) ? d.archivedCats.find((c) => c.id === old.categoryId && c.kind === type) : undefined;

  // Remembers which category a note used last time, until the person picks one.
  useEffect(() => {
    if (picked || type === 'transfer') return;
    const c = d.history[note.trim().toLowerCase()];
    setCategory(c && cats.some((x) => x.id === c) ? c : null);
  }, [note, type, picked]);

  const press = (k: string) => {
    if (Platform.OS !== 'web') void Haptics.selectionAsync();
    setErrors({});
    setText((v) => pressKey(v, k, expOf(accountId)));
  };
  // A keyboard should work on a laptop or tablet too.
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const on = (e: KeyboardEvent) => {
      if (['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement).tagName) || e.metaKey || e.ctrlKey) return;
      const k = ({ Backspace: 'back', '*': '×', '/': '÷' } as Record<string, string>)[e.key] ?? e.key;
      if (/^[\d.+\-×÷]$/.test(k) || k === 'back') { e.preventDefault(); press(k); }
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  });

  const repeat = (x: Tx) => {
    if (type === 'transfer' && !d.accounts.some((a) => a.id === x.toAccountId)) return;
    setText(toDecimal(x.amount, currency(x.currency).exponent).replace(/\.0+$/, ''));
    setAccount(x.accountId); setTo(x.toAccountId); setCategory(x.categoryId); setPicked(true); setNote(x.note);
    if (x.toAmount && x.toCurrency !== x.currency) setReceived(toDecimal(x.toAmount, currency(x.toCurrency!).exponent));
  };
  const save = (again: boolean) => submit(async () => {
    const value = readAmount(() => evaluate(text, expOf(accountId)), 'amount');
    if (type === 'transfer' && !toId) throw new ValidationError('toAccountId', 'Choose where it goes');
    const input: TxInput = { type, amount: value, accountId, categoryId: type === 'transfer' ? null : categoryId, toAccountId: type === 'transfer' ? toId : null, note, date, time,
      toAmount: cross ? readAmount(() => parseAmount(received, currency(to!.currency).exponent), 'toAmount') : null };
    const id = await repo.saveTx(input, old?.id);
    if (!old) await setPref('lastAccount', accountId);
    const b = type === 'expense' ? (await repo.budgets(today, Number(prefs.alertAt ?? 80))).filter((x) => !x.categoryId || x.categoryId === categoryId || x.categoryId === d.cats.find((c) => c.id === categoryId)?.parentId).sort((x, y) => Number(!x.categoryId) - Number(!y.categoryId))[0] : undefined;
    return { id, value, b };
  }, ({ id, value, b }) => {
    const m = formatMoney(value, code, { trim: true });
    const tail = b && prefs.hide !== '1' ? b.status.remaining < 0 ? `. ${b.name} is ${formatMoney(-b.status.remaining, repo.base, { trim: true })} over` : `. ${formatMoney(b.status.remaining, repo.base, { trim: true })} left for ${b.name}` : '';
    toast(old ? { message: `Saved${tail}` } : { message: `${m} ${type === 'expense' ? 'spent' : type === 'income' ? 'received' : 'moved'}${tail}`, undo: () => repo.deleteTx(id) });
    if (again) { setText(''); setNote(''); setReceived(''); setCategory(null); setPicked(false); setTime(nowTime()); } else goBack();
  });
  const remove = () => submit(() => repo.deleteTx(old!.id), () => { toast({ message: 'Entry deleted', undo: () => repo.restoreTx(old!.id) }); goBack(); });

  const accts = accountOptions(d.accounts, t);
  if (old && !account) accts.unshift({ value: old.accountId, label: `${old.accountName} (archived)`, detail: '' });
  const affected = type === 'expense' ? d.budgets.find((b) => b.categoryId && (b.categoryId === categoryId || b.categoryId === d.cats.find((c) => c.id === categoryId)?.parentId)) : undefined;

  return (
    <Screen close title={old ? 'Edit entry' : 'New entry'} actions={old ? <IconButton icon="trash-outline" label="Delete entry" color={t.negative} onPress={() => setConfirm(true)} /> : <IconButton icon="chatbubble-ellipses-outline" label="Quick entry by text" onPress={() => router.replace('/quick')} />}
      footer={
        <>
          {!typing && <View style={{ gap: 6 }}>
            {KEYS.map((row, i) => (
              <View key={i} style={{ flexDirection: 'row', gap: 6 }}>
                {row.map((k) => {
                  const op = '÷×-+'.includes(k);
                  return (
                    <Tap key={k} testID={`key-${k}`} label={{ back: 'Delete digit', '÷': 'Divide', '×': 'Multiply', '-': 'Minus', '+': 'Plus', '.': 'Decimal point' }[k] ?? k} onPress={() => press(k)} onLongPress={k === 'back' ? () => press('clear') : undefined}
                      style={{ flex: 1, height: 46, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: op ? t.primarySoft : t.surface }}>
                      {k === 'back' ? <Icon name="backspace-outline" size={22} color={t.ink} /> : <T v="title" tone={op ? 'primary' : 'ink'} style={{ fontSize: 20, lineHeight: 26 }}>{k === '-' ? '−' : k}</T>}
                    </Tap>
                  );
                })}
              </View>
            ))}
          </View>}
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {!old && <Button testID="save-again" kind="soft" title="Save, add more" busy={busy} onPress={() => save(true)} style={{ flex: 1 }} />}
            <Button testID="save-entry" title="Save" busy={busy} onPress={() => save(false)} style={{ flex: 1 }} />
          </View>
        </>
      }>
      <Segmented label="Entry type" value={type} onChange={(v) => { setType(v); setCategory(null); setPicked(false); setErrors({}); }} options={[{ value: 'expense', label: 'Expense' }, { value: 'income', label: 'Income' }, { value: 'transfer', label: 'Transfer' }]} />
      <View style={{ alignItems: 'center', gap: 2 }}>
        <T v="hero" lines={1} accessibilityLabel={`Amount ${text || '0'}`} tone={text ? 'ink' : 'ink3'} style={{ fontVariant: ['tabular-nums'] }}>{symbolOf(code)}{text.replace(/-/g, '−') || '0'}</T>
        {isExpression(text) && amount !== null && <Money value={amount} code={code} tone="primary" v="heading" />}
        {errors.amount && <T v="small" tone="negative" accessibilityRole="alert">{errors.amount}</T>}
      </View>
      {!old && !text && !note && d.recent[type].length > 0 && (
        <FieldShell label="Repeat a recent entry">
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {d.recent[type].map((x) => <Tap key={x.id} label={`Repeat ${x.note}`} onPress={() => repeat(x)} style={{ backgroundColor: t.surface, borderRadius: radius.md, paddingHorizontal: 14, paddingVertical: 10, maxWidth: 180 }}><T v="label" lines={1}>{x.note}</T><Money value={x.amount} code={x.currency} v="small" tone="ink2" trim hidden={prefs.hide === '1'} /></Tap>)}
          </ScrollView>
        </FieldShell>
      )}
      {type === 'transfer' ? (
        <>
          <View style={{ flexDirection: 'row', gap: 6, alignItems: 'flex-end' }}>
            <View style={{ flex: 1 }}><Select testID="account" label="From" value={accountId} onChange={setAccount} options={accts} error={errors.accountId} /></View>
            <View style={{ paddingBottom: 3 }}><IconButton icon="swap-horizontal" label="Swap accounts" disabled={!toId} onPress={() => { const a = accountId; setAccount(toId!); setTo(a); setReceived(''); }} /></View>
            <View style={{ flex: 1 }}><Select testID="to-account" label="To" value={toId} onChange={setTo} options={accts.filter((a) => a.value !== accountId)} /></View>
          </View>
          {errors.toAccountId && <T v="small" tone="negative" accessibilityRole="alert">{errors.toAccountId}</T>}
          {cross && <AmountField symbol={symbolOf(to!.currency)} label={`Amount received in ${to!.name}`} value={received} onChange={setReceived} error={errors.toAmount} hint="Enter what actually arrived, after fees and conversion." />}
        </>
      ) : (
        <>
          <Select testID="account" label={type === 'income' ? 'Goes into' : 'Paid from'} value={accountId} onChange={setAccount} options={accts} error={errors.accountId ?? errors.rate} />
          <FieldShell label="Category" error={errors.categoryId}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {[...cats, ...(kept ? [kept] : [])].map((c) => <Chip key={c.id} title={c.name} icon={c.icon} color={slot(t, c.color)} on={categoryId === c.id} onPress={() => { setCategory(categoryId === c.id ? null : c.id); setPicked(true); }} />)}
              <Chip title="New" icon="add" onPress={() => router.push({ pathname: '/categories', params: { add: type } })} />
            </View>
          </FieldShell>
          {affected && <BudgetLine b={affected} code={repo.base} hidden={prefs.hide === '1'} />}
        </>
      )}
      <Field label="Note" value={note} onChangeText={setNote} placeholder={type === 'income' ? 'For example, salary' : type === 'transfer' ? 'For example, savings' : 'For example, lunch'} maxLength={200} error={errors.note} returnKeyType="done" />
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <View style={{ flex: 3 }}><DateField testID="date" label="Date" value={date} today={today} max={today} onChange={(v) => setDate(v!)} error={errors.date} /></View>
        <View style={{ flex: 2 }}><Field label="Time" value={time} onChangeText={setTime} placeholder="14:30" maxLength={5} error={errors.time} inputMode="text" /></View>
      </View>
      <Confirm open={confirm} onClose={() => setConfirm(false)} title="Delete this entry?" message="Balances, budgets and reports update right away. You can undo it from the message that follows." action="Delete entry" onConfirm={remove} />
    </Screen>
  );
}
