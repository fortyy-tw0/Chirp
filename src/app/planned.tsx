import { router } from 'expo-router';
import { View } from 'react-native';
import { addDays, shortDate } from '../core/dates';
import { sum } from '../core/money';
import { describe, nextOccurrence } from '../core/recurrence';
import type { DueItem } from '../db/types';
import { useApp, useQuery, useSubmit } from '../state/app';
import { Async, Badge, Button, Card, dueLabel, Empty, IconButton, Money, Row, Screen, Section, T } from '../ui/kit';
import { slot } from '../ui/shared';
import { radius, useTheme } from '../ui/theme';

export default function Planned() {
  const { repo, today, prefs, toast } = useApp();
  const t = useTheme();
  const { submit, busy } = useSubmit();
  const hidden = prefs.hide === '1';
  const q = useQuery(async (r) => ({ due: await r.due(addDays(today, 30)), rules: await r.rules(), flow: await r.flowItems(addDays(today, 30)) }), [today]);
  const edit = (id?: string) => router.push({ pathname: '/planned-edit', params: id ? { id } : {} });
  const pay = (x: DueItem) => submit(() => repo.payOccurrence(x.rule.id, x.date, today, new Date().toTimeString().slice(0, 5)), () => toast({ message: `${x.rule.name} added to activity`, undo: () => repo.reopenOccurrence(x.rule.id, x.date) }));
  const skip = (x: DueItem) => submit(() => repo.skipOccurrence(x.rule.id, x.date), () => toast({ message: `${x.rule.name} skipped`, undo: () => repo.reopenOccurrence(x.rule.id, x.date) }));
  return (
    <Screen back title="Planned" actions={<IconButton icon="add" label="New planned item" onPress={() => edit()} />}>
      <Async q={q}>{({ due, rules, flow }) => {
        if (!rules.length) return <Empty icon="repeat-outline" pose="write" title="Nothing planned" body="Add rent, subscriptions and paydays once. Chirp lists each one when it is due." action="Add the first one" onAction={() => edit()} />;
        const now = due.filter((x) => x.date <= today);
        const later = due.filter((x) => x.date > today);
        const out = -sum(flow.filter((f) => f.amount < 0).map((f) => f.amount));
        const inn = sum(flow.filter((f) => f.amount > 0).map((f) => f.amount));
        const line = (x: DueItem, i: number) => <Row key={x.rule.id + x.date} first={i === 0} title={x.rule.name} subtitle={`${dueLabel(x.date, today)}, ${shortDate(x.date)}`} onPress={() => edit(x.rule.id)} left={<Badge icon={x.rule.icon ?? 'repeat'} color={slot(t, x.rule.color)} />} right={<Money value={(x.rule.kind === 'income' ? 1 : -1) * x.rule.amount} code={x.rule.currency} sign trim tone={x.rule.kind === 'income' ? 'positive' : 'ink'} hidden={hidden} />} />;
        return (
          <>
            <View style={{ backgroundColor: t.surface, borderRadius: radius.xl, padding: 20, gap: 10 }}>
              <T v="small" tone="ink3">Next 30 days</T>
              <View style={{ flexDirection: 'row', gap: 12 }}><View style={{ flex: 1 }}><T v="small" tone="ink3">Going out</T><Money value={out} code={repo.base} v="title" tone="ink" trim hidden={hidden} /></View><View style={{ flex: 1 }}><T v="small" tone="ink3">Coming in</T><Money value={inn} code={repo.base} v="title" tone="ink" trim hidden={hidden} /></View></View>
            </View>
            {now.length > 0 && <Section title="Needs your attention"><View style={{ gap: 10 }}>{now.map((x) => <Card key={x.rule.id + x.date} pad={false}>{line(x, 0)}<View style={{ flexDirection: 'row', gap: 8, padding: 12, paddingTop: 0 }}><Button title={x.rule.kind === 'income' ? 'Received' : 'Mark as paid'} disabled={busy} onPress={() => pay(x)} style={{ flex: 2 }} /><Button kind="soft" title="Skip" disabled={busy} onPress={() => skip(x)} style={{ flex: 1 }} /></View></Card>)}</View></Section>}
            <Section title="Coming up">{later.length ? <Card pad={false}>{later.map(line)}</Card> : <T tone="ink2">Nothing else in the next 30 days.</T>}</Section>
            <Section title="All planned items"><Card pad={false}>{rules.map((r, i) => { const next = nextOccurrence(r, r.activeFrom > today ? r.activeFrom : today); return <Row key={r.id} first={i === 0} chevron onPress={() => edit(r.id)} title={r.name} subtitle={`${describe(r)}${r.autoPost ? ', added automatically' : ''}${next ? `, next ${shortDate(next)}` : ', finished'}`} left={<Badge icon={r.icon ?? 'repeat'} color={slot(t, r.color)} />} right={<Money value={r.amount} code={r.currency} trim hidden={hidden} />} />; })}</Card></Section>
          </>
        );
      }}</Async>
    </Screen>
  );
}
