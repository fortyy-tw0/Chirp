import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import type { Category } from '../db/types';
import { useApp, useQuery, useSubmit } from '../state/app';
import { Async, Badge, Button, Card, Field, FieldShell, goBack, Icon, IconButton, Row, Screen, Segmented, Select, Sheet, T, Tap } from '../ui/kit';
import { orderCategories, slot } from '../ui/shared';
import { useTheme } from '../ui/theme';
import { ColorPick } from './account-edit';

const ICONS = ['restaurant', 'basket', 'cafe', 'bus', 'car', 'airplane', 'receipt', 'home', 'bag-handle', 'shirt', 'game-controller', 'musical-notes', 'film', 'medkit', 'fitness', 'school', 'book', 'paw', 'people', 'heart', 'gift', 'phone-portrait', 'wifi', 'flash', 'water', 'construct', 'briefcase', 'laptop', 'trending-up', 'cash', 'card', 'leaf'];
export default function Categories() {
  const { add } = useLocalSearchParams<{ add?: 'expense' | 'income' }>();
  const t = useTheme();
  const [kind, setKind] = useState<'expense' | 'income'>(add ?? 'expense');
  const [edit, setEdit] = useState<Category | 'new' | null>(add ? 'new' : null);
  const q = useQuery((r) => r.categories());
  return (
    <Screen back title="Categories" actions={<IconButton icon="add" label="New category" onPress={() => setEdit('new')} />}>
      <Segmented label="Category type" value={kind} onChange={setKind} options={[{ value: 'expense', label: 'Spending' }, { value: 'income', label: 'Income' }]} />
      <Async q={q}>{(all) => <Card pad={false}>{orderCategories(all.filter((c) => c.kind === kind)).map((c, i) => <Row key={c.id} first={i === 0} chevron title={c.name} subtitle={c.parentName ? `In ${c.parentName}` : undefined} left={<View style={{ marginLeft: c.parentName ? 20 : 0 }}><Badge icon={c.icon} color={slot(t, c.color)} size={c.parentName ? 34 : 42} /></View>} onPress={() => setEdit(c)} />)}</Card>}</Async>
      <Sheet open={!!edit} onClose={() => setEdit(null)} title={edit === 'new' ? 'New category' : 'Edit category'}>{edit && q.data && <Form c={edit === 'new' ? null : edit} kind={kind} all={q.data} done={() => { setEdit(null); if (add) goBack(); }} />}</Sheet>
    </Screen>
  );
}
function Form({ c, kind, all, done }: { c: Category | null; kind: 'expense' | 'income'; all: Category[]; done: () => void }) {
  const { repo, toast } = useApp();
  const t = useTheme();
  const { errors, submit, busy } = useSubmit();
  const [name, setName] = useState(c?.name ?? '');
  const [icon, setIcon] = useState(c?.icon ?? 'pricetag');
  const [color, setColor] = useState(c?.color ?? 0);
  const [parentId, setParent] = useState<string | null>(c?.parentId ?? null);
  const parents = all.filter((x) => x.kind === kind && !x.parentId && x.id !== c?.id);
  return (
    <>
      <Field label="Name" value={name} onChangeText={setName} placeholder="For example, Pets" error={errors.name} maxLength={30} />
      <Select label="Part of" value={parentId} onChange={setParent} error={errors.parentId} hint="Subcategories count toward their parent’s budget and reports." options={[{ value: null, label: 'Nothing, it stands alone' }, ...parents.map((p) => ({ value: p.id, label: p.name, icon: p.icon, color: slot(t, p.color) }))]} />
      <FieldShell label="Icon"><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{ICONS.map((i) => <Tap key={i} role="radio" selected={icon === i} label={i.replace(/-/g, ' ')} onPress={() => setIcon(i)} style={{ width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: icon === i ? t.primarySoft : t.surface, borderWidth: 1.5, borderColor: icon === i ? t.primary : 'transparent' }}><Icon name={i} color={icon === i ? t.primary : t.ink2} /></Tap>)}</View></FieldShell>
      <ColorPick value={color} onChange={setColor} colors={t.series} />
      <Button title={c ? 'Save changes' : 'Add category'} busy={busy} onPress={() => submit(() => repo.saveCategory({ name, kind, icon, color, parentId }, c?.id), () => { toast({ message: c ? 'Category saved' : 'Category added' }); done(); })} />
      {c && <><Button kind="danger" title="Archive category" busy={busy} onPress={() => submit(() => repo.archiveCategory(c.id), () => { toast({ message: `${c.name} archived` }); done(); })} />{errors.category ? <T v="small" tone="negative" accessibilityRole="alert">{errors.category}</T> : <T v="small" tone="ink3">Past entries keep an archived category. It just stops being offered.</T>}</>}
    </>
  );
}
