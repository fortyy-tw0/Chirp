import type { ReactNode } from 'react';
import { useState } from 'react';
import { View } from 'react-native';
import { useApp } from '../state/app';
import { AccessoryIcon, type Pose, type Slot, SLOTS, WARDROBE } from '../ui/accessories';
import { Button, Icon, Screen, Section, T, Tap } from '../ui/kit';
import { MascotBanner } from '../ui/MascotBanner';
import { Scene, SCENES } from '../ui/Scene';
import { radius, useTheme } from '../ui/theme';

const PREF: Record<Slot, string> = { head: 'wearHead', eyes: 'wearEyes', neck: 'wearNeck' };
const LINES: [Pose, string][] = [['smile', 'How do I look?'], ['logo', 'Ooh, I like this one!'], ['cheer', 'Perfect fit!'], ['wave', 'Ready to go out.'], ['think', 'Hmm, what else?'], ['hello', 'Hi there!'], ['content', 'So comfy.'], ['look', 'Let me take a closer look.'], ['run', 'Off we go!'], ['tired', 'Phew, that was a lot of outfits.']];

export default function Mascot() {
  const { prefs, setPref } = useApp();
  const [turn, setTurn] = useState(0);
  const [pose, line] = LINES[turn % LINES.length];
  const set = (key: string, value: string) => { void setPref(key, value); setTurn((n) => n + 1); };
  const scene = SCENES.some((s) => s.id === prefs.scene) ? prefs.scene : 'fields';
  const dressed = SLOTS.some((s) => prefs[PREF[s]]) || scene !== 'fields';
  return (
    <Screen back title="Mascot">
      <MascotBanner still pose={pose} label={`${line} Change pose`} onPress={() => setTurn((n) => n + 1)}><T>{line}</T></MascotBanner>
      <Section title="Background">
        <Grid label="Background">{SCENES.map((s) => <Tile key={s.id} name={s.name} on={scene === s.id} onPress={() => set('scene', s.id)} fill><Scene id={s.id} /></Tile>)}</Grid>
      </Section>
      {SLOTS.map((slot) => {
        const { title, items } = WARDROBE[slot];
        const now = prefs[PREF[slot]] in items ? prefs[PREF[slot]] : '';
        return (
          <Section key={slot} title={title}>
            <Grid label={title}>
              <Tile name="None" on={!now} onPress={() => set(PREF[slot], '')}><Icon name="ban-outline" size={24} /></Tile>
              {Object.entries(items).map(([id, x]) => <Tile key={id} name={x.name} on={now === id} onPress={() => set(PREF[slot], id)}><AccessoryIcon slot={slot} id={id} size={58} /></Tile>)}
            </Grid>
          </Section>
        );
      })}
      {dressed && <Button kind="soft" title="Back to the original look" onPress={() => { for (const s of SLOTS) void setPref(PREF[s], ''); set('scene', 'fields'); }} />}
    </Screen>
  );
}
function Grid({ label, children }: { label: string; children: ReactNode }) {
  return <View accessibilityRole="radiogroup" accessibilityLabel={label} style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -5, rowGap: 12 }}>{children}</View>;
}
function Tile({ name, on, onPress, children, fill }: { name: string; on: boolean; onPress: () => void; children: ReactNode; fill?: boolean }) {
  const t = useTheme();
  return (
    <Tap role="radio" selected={on} label={name} onPress={onPress} style={{ width: '33.33%', paddingHorizontal: 5, gap: 6 }}>
      <View style={{ height: 78, borderRadius: radius.lg, borderWidth: 2.5, borderColor: on ? t.accent : 'transparent', backgroundColor: t.surface }}>
        <View style={{ flex: 1, borderRadius: radius.lg - 3, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', margin: fill && on ? 2 : 0 }}>{children}</View>
      </View>
      <T v="tiny" tone={on ? 'ink' : 'ink3'} center>{name}</T>
    </Tap>
  );
}
