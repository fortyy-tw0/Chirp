import { useState } from 'react';
import { View } from 'react-native';
import type { AccountType } from '../db/types';
import { Button, FieldShell, Icon, PickerFace, Sheet, T, Tap } from './kit';
import { ACCOUNT_TYPES } from './shared';
import { font, radius, useTheme } from './theme';

/** Chooses what kind of account this is, one card for each. */
export function TypePick({ value, onChange }: { value: AccountType; onChange: (k: AccountType) => void }) {
  const t = useTheme();
  const [open, setOpen] = useState(false);
  // "Investment" came before stocks, crypto and assets. It stays for accounts that use it.
  const kinds = (Object.keys(ACCOUNT_TYPES) as AccountType[]).filter((k) => k !== 'investment' || value === k);
  return (
    <FieldShell label="Account type">
      <PickerFace testID="account-type" label="Account type" text={ACCOUNT_TYPES[value].label} icon={ACCOUNT_TYPES[value].icon} onPress={() => setOpen(true)} />
      <Sheet open={open} onClose={() => setOpen(false)} title="Account type" about="Choose how Chirp should treat this account.">
        <View style={{ gap: 8 }}>
          {kinds.map((k) => {
            const on = k === value, { label, icon, about } = ACCOUNT_TYPES[k];
            return (
              <Tap key={k} role="radio" selected={on} label={label} hint={about} onPress={() => { onChange(k); setOpen(false); }}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 58, paddingHorizontal: 14, paddingVertical: 7, borderRadius: radius.lg, borderWidth: 1, borderColor: on ? t.accent : t.line, backgroundColor: on ? t.primarySoft : t.surface }}>
                <View style={{ width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? t.markSoft : t.sunken }}><Icon name={icon} size={19} color={on ? t.primary : t.ink3} /></View>
                <View style={{ flex: 1 }}><T tone={on ? 'primary' : 'ink'} style={font.bold}>{label}</T><T v="small" tone={on ? 'primary' : 'ink3'}>{about}</T></View>
                <Icon name={on ? 'checkmark-circle' : 'chevron-forward'} size={on ? 23 : 17} color={on ? t.primary : t.ink3} />
              </Tap>
            );
          })}
        </View>
        <Button kind="soft" title="Cancel" onPress={() => setOpen(false)} />
      </Sheet>
    </FieldShell>
  );
}
