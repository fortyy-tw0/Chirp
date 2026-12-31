import { useEffect, useRef, useState } from 'react';
import { type GestureResponderEvent, Image, Platform, StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { hexOf, type Hsv, isPicked, pickedColor, readHex, toHex, toHsv } from '../core/colors';
import { Card, Field, FieldShell, Icon, T, Tap } from './kit';
import { radius, useTheme } from './theme';

const WHEEL = 184, KNOB = 26, BAR = 30;
const DRAG = Platform.OS === 'web' ? ({ touchAction: 'none', userSelect: 'none', cursor: 'pointer' } as object) : null;

/** Follows a finger from where it lands, also outside the shape, without letting the page scroll. */
function useDrag(at: (x: number, y: number) => void) {
  const from = useRef({ x: 0, y: 0 });
  return {
    onStartShouldSetResponder: () => true,
    onMoveShouldSetResponder: () => true,
    onResponderTerminationRequest: () => false,
    onResponderGrant: ({ nativeEvent: e }: GestureResponderEvent) => { from.current = { x: e.pageX - e.locationX, y: e.pageY - e.locationY }; at(e.locationX, e.locationY); },
    onResponderMove: ({ nativeEvent: e }: GestureResponderEvent) => at(e.pageX - from.current.x, e.pageY - from.current.y),
  };
}
const knob = (color: string) => ({ position: 'absolute', width: KNOB, height: KNOB, borderRadius: KNOB / 2, borderWidth: 3, borderColor: '#FFFFFF', backgroundColor: color, boxShadow: '0 1px 4px rgba(0,0,0,0.5)' }) as const;

/** Any color: a wheel for the hue and how strong it is, a bar for how bright, and a code to type instead. `list` is where a color saved as a place in the theme's list comes from. */
export function ColorPick({ value, onChange, list, open: first = false, reset }: { value: number; onChange: (n: number) => void; list: readonly string[]; /** Shows the wheel from the start. */ open?: boolean; /** The way back to a bank's own color. */ reset?: { label: string; onPress: () => void } }) {
  const t = useTheme();
  const hex = hexOf(value, list);
  const [open, setOpen] = useState(first);
  // Kept apart from the saved color, because black and grey have no hue to go back to.
  const [hsv, setHsv] = useState<Hsv>(() => toHsv(hex));
  const [text, setText] = useState(hex);
  const [width, setWidth] = useState(0);
  useEffect(() => { if (toHex(hsv) !== hex) setHsv(toHsv(hex)); if (readHex(text) !== hex) setText(hex); }, [hex]);
  const set = (x: Hsv) => { const c = toHex(x); setHsv(x); setText(c); onChange(pickedColor(c)); };
  const [h, s, v] = hsv;
  // The theme's colors are deep, and on black the wheel would show nothing, so both start a choice at full brightness.
  const light = !isPicked(value) || v < 0.1 ? 1 : v;
  const r = WHEEL / 2;
  const wheel = useDrag((x, y) => {
    const dx = x - r, dy = y - r;
    set([(Math.atan2(dy, dx) * 180 / Math.PI + 360) % 360, Math.min(1, Math.hypot(dx, dy) / r), light]);
  });
  const bar = useDrag((x) => { if (width) set([h, s, Math.max(0, Math.min(1, (x - BAR / 2) / (width - BAR)))]); });
  const a = (h * Math.PI) / 180;
  return (
    <FieldShell label="Color">
      <Card style={{ borderRadius: radius.md, padding: 12, gap: 16 }}>
        <Tap label={`Color, ${hex}. ${open ? 'Hide' : 'Show'} the color wheel`} onPress={() => setOpen(!open)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View testID="color-now" style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: hex, borderWidth: 1, borderColor: t.line }} />
          <T style={{ flex: 1 }}>{open ? 'Pick any color' : 'Change color'}</T>
          <Icon name={open ? 'chevron-up' : 'chevron-down'} size={18} color={t.ink3} />
        </Tap>
        {open && <>
          <View testID="color-wheel" aria-label="Color wheel. Drag to choose, or type a code below" role="img" {...wheel} style={[{ width: WHEEL, height: WHEEL, alignSelf: 'center' }, DRAG]}>
            <View pointerEvents="none" style={StyleSheet.absoluteFill}>
              <Image source={require('../../assets/color-wheel.png')} accessible={false} style={{ width: WHEEL, height: WHEEL }} />
              <View style={[StyleSheet.absoluteFill, { borderRadius: r, backgroundColor: '#000000', opacity: 1 - light }]} />
              <View style={[knob(hex), { left: r + Math.cos(a) * s * r - KNOB / 2, top: r + Math.sin(a) * s * r - KNOB / 2 }]} />
            </View>
          </View>
          <View testID="color-light" aria-label="Brightness. Drag to choose" role="img" onLayout={(e) => setWidth(e.nativeEvent.layout.width)} {...bar} style={[{ height: BAR, justifyContent: 'center' }, DRAG]}>
            <View pointerEvents="none" style={StyleSheet.absoluteFill}>
              <View style={{ marginVertical: 7, height: BAR - 14, borderRadius: BAR, overflow: 'hidden' }}>
                <Svg width="100%" height="100%" aria-hidden><Defs><LinearGradient id="light" x1={0} y1={0} x2={1} y2={0}><Stop offset={0} stopColor="#000000" /><Stop offset={1} stopColor={toHex([h, s, 1])} /></LinearGradient></Defs><Rect width="100%" height="100%" fill="url(#light)" /></Svg>
              </View>
              {width > 0 && <View style={[knob(hex), { top: (BAR - KNOB) / 2, left: (BAR - KNOB) / 2 + v * (width - BAR) }]} />}
            </View>
          </View>
          <Field label="Color code" value={text} maxLength={7} autoCapitalize="characters" autoCorrect={false} onChangeText={(x) => { setText(x); const c = readHex(x); if (c && c !== hex) { setHsv(toHsv(c)); onChange(pickedColor(c)); } }} onBlur={() => setText(hex)} />
        </>}
        {reset && <Tap label={reset.label} onPress={reset.onPress} style={{ minHeight: 32, justifyContent: 'center' }}><T v="label" tone="primary">{reset.label}</T></Tap>}
      </Card>
    </FieldShell>
  );
}
