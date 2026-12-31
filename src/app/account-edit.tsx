import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { type Brand, BRAND_KINDS, brandOf, freeName } from '../core/brands';
import { CURRENCIES, currency, normalizeRate, parseAmount, toDecimal } from '../core/money';
import { ValidationError } from '../db/repo';
import type { Account, AccountType } from '../db/types';
import { readAmount, symbolOf, useApp, useQuery, useSubmit } from '../state/app';
import { AmountField, Async, Button, Chip, Field, FieldShell, goBack, Screen, Select, T, Tap } from '../ui/kit';
import { BrandPick } from '../ui/BrandPick';
import { ACCOUNT_TYPES } from '../ui/shared';
import { useTheme } from '../ui/theme';

export const ColorPick = ({ value, onChange, colors }: { value: number; onChange: (n: number) => void; colors: string[] }) => {
  const names = ['Blue', 'Orange', 'Teal', 'Yellow', 'Pink', 'Green', 'Violet', colors[7] === '#534F3E' ? 'Grey' : 'Red'];
  const t = useTheme();
  return <FieldShell label="Color"><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{colors.map((c, i) => <Tap key={c} role="radio" selected={i === value} label={names[i]} onPress={() => onChange(i)} style={{ width: 44, height: 44, borderRadius: 22, borderWidth: 3, borderColor: i === value ? t.ink : 'transparent', padding: 4 }}><View style={{ flex: 1, borderRadius: 20, backgroundColor: c }} /></Tap>)}</View></FieldShell>;
};
export default function AccountEdit() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const q = useQuery(async (r) => ({ a: id ? (await r.accounts()).find((x) => x.id === id) ?? null : null, names: (await r.accounts()).map((x) => x.name), rates: await r.rates() }), [id]);
  return <Screen close title={id ? 'Edit account' : 'New account'}><Async q={q}>{(d) => (id && !d.a ? <T>This account no longer exists.</T> : <Form a={d.a} names={d.names} rates={d.rates} />)}</Async></Screen>;
}
function Form({ a, names, rates }: { a: Account | null; names: string[]; rates: Record<string, { rate: string }> }) {
  const { repo, toast } = useApp();
  const t = useTheme();
  const { errors, submit, busy } = useSubmit();
  const [name, setName] = useState(a?.name ?? '');
  const [type, setType] = useState<AccountType>(a?.type ?? 'bank');
  const [typed, setTyped] = useState(!!a);
  const [code, setCode] = useState(a?.currency ?? repo.base);
  const owes = type === 'credit' || type === 'loan';
  const show = (v: number | null | undefined, c = code) => (v == null ? '' : toDecimal(v, currency(c).exponent));
  const wasOwing = a?.type === 'credit' || a?.type === 'loan';
  const [balance, setBalance] = useState(a ? show(wasOwing ? -a.balance : a.balance) : '');
  const [limit, setLimit] = useState(show(a?.creditLimit));
  const [due, setDue] = useState(a?.dueDay ? String(a.dueDay) : '');
  const [min, setMin] = useState(show(a?.minBalance));
  const keeps = !owes && type !== 'cash';
  const [rate, setRate] = useState(rates[code]?.rate ?? '');
  const [color, setColor] = useState(a?.color ?? names.length % 8);
  /** The name a chosen bank filled in, which the next choice may replace. */
  const [suggested, setSuggested] = useState(a && brandOf(a)?.name === a.name ? a.name : null);
  const [brand, setBrand] = useState(a?.brand ?? null);
  const chosen = brandOf({ name, type, brand });
  // A new account named after an e-wallet is one, unless the person has said otherwise.
  const rename = (v: string) => {
    setName(v);
    const b = brandOf({ name: v, type, brand });
    if (b && !typed) setType(BRAND_KINDS[b.kind].type);
  };
  const pick = (b: Brand | null) => {
    setBrand(b?.id ?? '');
    if (!b) return;
    if (!name.trim() || name === suggested) {
      const free = freeName(b.name, names.filter((x) => x !== a?.name));
      setName(free); setSuggested(free);
    }
    if (!typed) setType(BRAND_KINDS[b.kind].type);
  };
  const save = () => submit(async () => {
    const exp = currency(code).exponent;
    // The person sets today's balance. History stays, and the opening balance absorbs the difference.
    const typed = readAmount(() => parseAmount(balance || '0', exp), 'opening');
    const wanted = owes ? -typed : typed;
    return repo.saveAccount({
      name, type, currency: code, opening: a ? a.opening + (wanted - a.balance) : wanted, color, brand,
      creditLimit: type === 'credit' && limit ? readAmount(() => parseAmount(limit, exp), 'creditLimit') : null,
      minBalance: keeps && min ? readAmount(() => parseAmount(min, exp), 'minBalance') : null,
      dueDay: owes && due ? readAmount(() => { if (!/^\d{1,2}$/.test(due)) throw new Error('Use a day from 1 to 31'); return Number(due); }, 'dueDay') : null,
      rate: code === repo.base ? undefined : (() => { try { return normalizeRate(rate); } catch (e) { throw new ValidationError('rate', (e as Error).message); } })(),
    }, a?.id);
  }, () => { toast({ message: a ? 'Account saved' : 'Account added' }); goBack(); });
  return (
    <>
      <FieldShell label="Type"><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{(Object.keys(ACCOUNT_TYPES) as AccountType[]).map((k) => <Chip key={k} title={ACCOUNT_TYPES[k].label} icon={ACCOUNT_TYPES[k].icon} on={type === k} onPress={() => { setType(k); setTyped(true); }} />)}</View></FieldShell>
      {type !== 'cash' && <BrandPick value={chosen} onChange={pick} />}
      <Field label="Name" value={name} onChangeText={rename} placeholder="For example, Everyday Bank" error={errors.name} maxLength={40} />
      <Select label="Currency" value={code} onChange={(c) => { setCode(c); setRate(rates[c]?.rate ?? ''); }} options={CURRENCIES.map((c) => ({ value: c.code, label: `${c.name} (${c.code})` }))} error={errors.currency} />
      {code !== repo.base && <Field label={`1 ${code} in ${repo.base}`} value={rate} onChangeText={setRate} inputMode="decimal" placeholder="For example, 56.25" error={errors.rate} hint="You set the rate, so it works offline. Change it any time in Settings." />}
      <AmountField symbol={symbolOf(code)} label={owes ? 'Amount you owe now' : a ? 'Current balance' : 'Balance now'} value={balance} onChange={setBalance} error={errors.opening} hint={a ? 'Changing this corrects the starting balance. It does not count as income or spending.' : undefined} />
      {keeps && <AmountField symbol={symbolOf(code)} label="Maintaining balance" value={min} onChange={setMin} error={errors.minBalance} hint="Optional. The least your bank wants you to keep. Chirp leaves it out of what you can spend." />}
      {type === 'credit' && <AmountField symbol={symbolOf(code)} label="Credit limit" value={limit} onChange={setLimit} error={errors.creditLimit} hint="Optional" />}
      {owes && <Field label="Payment due day" value={due} onChangeText={setDue} inputMode="numeric" maxLength={2} placeholder="1 to 31" error={errors.dueDay} hint="Optional. Add a planned item if you want a reminder on Home." />}
      {!chosen && <ColorPick value={color} onChange={setColor} colors={t.cards} />}
      {/* The field at fault may be out of view above. */}
      {Object.keys(errors).length > 0 && <T tone="negative" accessibilityRole="alert">Not saved. {Object.values(errors)[0]}.</T>}
      <Button title={a ? 'Save changes' : 'Add account'} busy={busy} onPress={save} />
    </>
  );
}
