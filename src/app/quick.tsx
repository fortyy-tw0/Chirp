import { useState } from 'react';
import { View } from 'react-native';
import { currency } from '../core/money';
import { relativeDay } from '../core/dates';
import { type Draft, parseEntries } from '../core/parser';
import { useApp, useQuery, useSubmit } from '../state/app';
import { Async, Badge, Button, Card, Field, goBack, Icon, Money, Row, Screen, Select, T } from '../ui/kit';
import { categoryOptions, slot } from '../ui/shared';
import { useTheme } from '../ui/theme';

const EXAMPLES = ['coffee 120', 'salary 30k', 'groceries 1,450 yesterday'];
export default function Quick() {
  const { repo, today, prefs, toast } = useApp();
  const t = useTheme();
  const { submit, busy } = useSubmit();
  const [text, setText] = useState('');
  const [fixes, setFixes] = useState<Record<string, string | null>>({});
  const q = useQuery(async (r) => ({ accounts: await r.accounts(), cats: await r.categories(), history: await r.noteHistory() }));
  const d = q.data;
  const parsed = d ? parseEntries(text, {
    today, history: d.history, categories: d.cats, defaultAccountId: d.accounts.find((a) => a.id === prefs.lastAccount)?.id ?? d.accounts[0]?.id ?? null,
    accounts: d.accounts.map((a) => ({ id: a.id, name: a.name, currency: a.currency, exponent: currency(a.currency).exponent })),
  }) : [];
  // A correction belongs to its line of text, so editing another line keeps it.
  const drafts = parsed.map((p) => (p.ok ? { ...p, draft: { ...p.draft, categoryId: p.text in fixes ? fixes[p.text] : p.draft.categoryId } } : p));
  const good = drafts.filter((x): x is { ok: true; draft: Draft; text: string } => x.ok);
  const ready = good.length > 0 && good.length === drafts.length;
  const name = (id: string | null) => d?.accounts.find((a) => a.id === id)?.name ?? 'No account';
  const save = () => submit(() => repo.saveMany(good.map(({ draft }) => ({ ...draft, accountId: draft.accountId ?? '', time: new Date().toTimeString().slice(0, 5) }))), (ids) => {
    toast({ message: `Saved ${ids.length} ${ids.length === 1 ? 'entry' : 'entries'}`, undo: async () => { for (const id of ids) await repo.deleteTx(id); } });
    goBack();
  });
  return (
    <Screen close title="Quick entry" footer={<Button testID="quick-save" title={good.length > 1 ? `Save ${good.length} entries` : 'Save entry'} disabled={!ready} busy={busy} onPress={save} />}>
      <Field label="Say it your way" hint="One entry per line. To speak instead, tap the microphone on your keyboard." value={text} onChangeText={setText} multiline autoFocus placeholder={'coffee 120\nbus 45 yesterday'} style={{ minHeight: 104, textAlignVertical: 'top' }} autoCorrect={false} />
      <Async q={q} rows={2}>{() => text.trim() ? (
        <View style={{ gap: 10 }}>
          <T v="label" tone="ink2">Check before saving</T>
          {drafts.map((p, i) => p.ok ? (
            <Card key={i} style={{ gap: 12 }}>
              {(() => {
                const x = p.draft;
                const c = d!.cats.find((k) => k.id === x.categoryId);
                const code = d!.accounts.find((a) => a.id === x.accountId)?.currency ?? repo.base;
                return <>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                    <Badge icon={x.type === 'transfer' ? 'swap-horizontal' : c?.icon ?? 'help'} color={slot(t, c?.color)} />
                    <View style={{ flex: 1 }}><T v="heading">{x.note || (x.type === 'transfer' ? 'Transfer' : c?.name ?? 'Entry')}</T><T v="small" tone="ink3">{x.type === 'transfer' ? `${name(x.accountId)} to ${name(x.toAccountId)}` : name(x.accountId)}, {relativeDay(x.date, today)}</T></View>
                    <Money value={x.type === 'expense' ? -x.amount : x.amount} code={code} sign={x.type === 'income'} tone={x.type === 'income' ? 'positive' : 'ink'} />
                  </View>
                  {x.type !== 'transfer' && <Select label="Category" placeholder="Uncategorized" value={x.categoryId} onChange={(v) => setFixes({ ...fixes, [p.text]: v })} options={[{ value: null, label: 'Uncategorized' }, ...categoryOptions(d!.cats.filter((k) => k.kind === x.type), t)]} />}
                </>;
              })()}
            </Card>
          ) : <Card key={i} style={{ flexDirection: 'row', gap: 10, alignItems: 'center', backgroundColor: t.warnSoft }}><Icon name="alert-circle" color={t.warn} /><View style={{ flex: 1 }}><T style={{ fontStyle: 'italic' }} lines={1}>{p.text}</T><T v="small" tone="warn">{p.error}</T></View></Card>)}
        </View>
      ) : (
        <View style={{ gap: 8 }}><T v="label" tone="ink2">Try one</T><Card pad={false}>{[...EXAMPLES, ...(d!.accounts.length > 1 ? [`transfer 500 ${d!.accounts[0].name} to ${d!.accounts[1].name}`] : [])].map((e, i) => <Row key={e} first={i === 0} title={e} onPress={() => setText(e)} left={<Icon name="return-down-forward" size={18} />} />)}</Card>
          <T v="small" tone="ink3">Works offline. Nothing you type leaves this device.</T></View>
      )}</Async>
    </Screen>
  );
}
