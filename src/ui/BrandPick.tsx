import { useState } from 'react';
import { type Brand, BRAND_KINDS, type BrandKind, findBrands } from '../core/brands';
import { BrandMark } from './BrandMark';
import { Card, Field, FieldShell, Icon, PickerFace, Row, Sheet, T } from './kit';
import { useTheme } from './theme';

/** Chooses a bank or e-wallet from a searchable list. */
export function BrandPick({ value, onChange }: { value?: Brand; onChange: (b: Brand | null) => void }) {
  const t = useTheme();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const found = findBrands(text);
  const pick = (b: Brand | null) => { onChange(b); setOpen(false); setText(''); };
  const label = 'Bank or e-wallet';
  return (
    <FieldShell label={label} hint={value ? `The card uses ${value.name}'s color and logo.` : 'Optional. Gives the card its color and logo.'}>
      <PickerFace label={label} text={value?.name ?? 'None'} left={value && <BrandMark brand={value} size={26} />} onPress={() => setOpen(true)} />
      <Sheet open={open} onClose={() => { setOpen(false); setText(''); }} title={label}>
        <Field quiet label="Search banks and e-wallets" placeholder="Search banks and e-wallets" value={text} onChangeText={setText} autoCorrect={false} />
        {!text && <Card pad={false}><Row first option selected={!value} title="None" subtitle="Pick a color yourself" left={<Icon name="color-palette-outline" />} onPress={() => pick(null)} /></Card>}
        {(Object.keys(BRAND_KINDS) as BrandKind[]).map((k) => ({ k, rows: found.filter((b) => b.kind === k) })).filter((g) => g.rows.length).map(({ k, rows }) => [
          <T key={k} v="heading" accessibilityRole="header">{BRAND_KINDS[k].label}</T>,
          <Card key={`${k}-list`} pad={false}>{rows.map((b, i) => <Row key={b.id} option selected={b.id === value?.id} first={i === 0} title={b.name} left={<BrandMark brand={b} size={34} />} right={b.id === value?.id ? <Icon name="checkmark" color={t.primary} /> : undefined} onPress={() => pick(b)} />)}</Card>,
        ])}
        {!found.length && <T tone="ink2">No match. Close this list to name the account yourself and pick a color.</T>}
      </Sheet>
    </FieldShell>
  );
}
