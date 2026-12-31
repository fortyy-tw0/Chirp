import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useIsFocused } from 'expo-router';
import { createContext, type ReactNode, useContext, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator, Animated, Easing, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, type StyleProp, StyleSheet, Switch, Text, TextInput, type TextInputProps, type TextStyle, View, type ViewStyle,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { addMonths, type Day, daysInMonth, diffDays, isDay, monthStart, monthYear, relativeDay, shortDate, weekday } from '../core/dates';
import { formatMoney } from '../core/money';
import { Bird, type Pose } from './Bird';
import { Marker, NATIVE, Page, Stagger, useCount, useReduced } from './motion';
import { font, radius, space, type, useTheme } from './theme';

export type IconName = keyof typeof Ionicons.glyphMap;
type Tone = 'ink' | 'ink2' | 'ink3' | 'primary' | 'positive' | 'negative' | 'warn' | 'onAccent' | 'onHero' | 'onHero2';

/** Writes the words between `**` in bold. */
export function Phrase({ text, style }: { text: string; style?: StyleProp<TextStyle> }) {
  const t = useTheme();
  return <T tone="ink2" style={style}>{text.split('**').map((x, i) => (i % 2 ? <Text key={i} style={{ ...font.heavy, color: t.ink }}>{x}</Text> : x))}</T>;
}
export function T({ v = 'body', tone = 'ink', style, children, center, lines, ...rest }: { v?: keyof typeof type; tone?: Tone; style?: StyleProp<TextStyle>; children: ReactNode; center?: boolean; lines?: number; accessibilityRole?: 'header' | 'text' | 'alert'; accessibilityLabel?: string }) {
  const t = useTheme();
  return <Text maxFontSizeMultiplier={1.6} numberOfLines={lines} style={[type[v], { color: t[tone] }, center && { textAlign: 'center' }, style]} {...rest}>{children}</Text>;
}
/** An amount stands out a little more than a title of the same rank. */
const FIGURE = { fontSize: 18, lineHeight: 24 };
/** Amounts always use tabular figures and shrink rather than truncate. */
export function Money({ value, code, v = 'body', tone = 'ink', sign, trim, style, hidden, count = false }: { /** Counts up to the amount. For the one figure a card is about. */ count?: boolean; value: number; code: string; v?: keyof typeof type; tone?: Tone; sign?: boolean; trim?: boolean; style?: StyleProp<TextStyle>; hidden?: boolean }) {
  const t = useTheme();
  const now = useCount(value, count && !hidden);
  const text = hidden ? '••••••' : formatMoney(value, code, { sign, trim });
  return <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} maxFontSizeMultiplier={1.4} accessibilityLabel={hidden ? 'Hidden amount' : text} style={[type[v], { color: t[tone], ...(v === 'body' || v === 'small' ? font.bold : {}), fontVariant: ['tabular-nums'] }, v === 'title' && FIGURE, style]}>{now === value ? text : hidden ? text : formatMoney(now, code, { sign, trim })}</Text>;
}
export function Icon({ name, size = 20, color }: { name: string; size?: number; color?: string }) {
  const t = useTheme();
  const safe = (name in Ionicons.glyphMap ? name : 'pricetag') as IconName;
  return <Ionicons name={safe} size={size} color={color ?? t.ink2} accessible={false} importantForAccessibility="no" />;
}
export function Badge({ icon, color, size = 42 }: { icon: string; color: string; size?: number }) {
  return <View style={{ width: size, height: size, borderRadius: size * 0.32, backgroundColor: color + '22', alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={size * 0.48} color={color} /></View>;
}

const Press = Animated.createAnimatedComponent(Pressable);
export function Tap({ onPress, onLongPress, onPressOut, label, children, style, disabled, role = 'button', selected, hint, testID }: { onPress?: () => void; onLongPress?: () => void; onPressOut?: () => void; label?: string; children: ReactNode; style?: StyleProp<ViewStyle>; disabled?: boolean; role?: 'button' | 'tab' | 'radio' | 'link' | 'checkbox'; selected?: boolean; hint?: string; testID?: string }) {
  const t = useTheme();
  const [focus, setFocus] = useState(false);
  const [pressed, setPressed] = useState(false);
  const still = useReduced();
  const size = useRef(new Animated.Value(1)).current;
  const press = (on: boolean) => { setPressed(on); if (!still || !on) Animated.spring(size, { toValue: on ? 0.96 : 1, speed: on ? 50 : 18, bounciness: on ? 0 : 10, useNativeDriver: NATIVE, isInteraction: false }).start(); };
  const state = role === 'radio' || role === 'checkbox' ? { checked: !!selected, disabled } : { selected, disabled };
  return (
    <Press testID={testID} onPress={onPress} onLongPress={onLongPress} onPressIn={() => press(true)} onPressOut={() => { press(false); onPressOut?.(); }} disabled={disabled} accessibilityRole={role} accessibilityLabel={label} accessibilityHint={hint} accessibilityState={state}
      aria-checked={role === 'radio' || role === 'checkbox' ? !!selected : undefined} aria-selected={role === 'tab' ? !!selected : undefined}
      onFocus={(e) => setFocus(Platform.OS === 'web' && (e.target as unknown as Element).matches(':focus-visible'))} onBlur={() => setFocus(false)}
      style={[style, { transform: [{ scale: size }] }, pressed && { opacity: 0.75 }, disabled && { opacity: 0.45 }, Platform.OS === 'web' && focus && ({ outlineStyle: 'solid', outlineWidth: 2, outlineColor: t.primary, outlineOffset: 2 } as object)]}>
      {children}
    </Press>
  );
}

export function Button({ title, onPress, kind = 'primary', icon, busy, disabled, style, testID }: { title: string; onPress: () => void; kind?: 'primary' | 'soft' | 'danger' | 'ghost'; icon?: IconName; busy?: boolean; disabled?: boolean; style?: StyleProp<ViewStyle>; testID?: string }) {
  const t = useTheme();
  const [bg, fg] = { primary: [t.accent, t.onAccent], soft: [t.primarySoft, t.primary], danger: [t.negativeSoft, t.negative], ghost: ['transparent', t.primary] }[kind];
  return (
    <Tap testID={testID} onPress={onPress} label={title} disabled={disabled || busy} style={[{ minHeight: 48, borderRadius: radius.pill, backgroundColor: bg, paddingHorizontal: space.lg, paddingVertical: space.md, flexDirection: 'row', gap: space.sm, alignItems: 'center', justifyContent: 'center' }, style]}>
      {busy ? <ActivityIndicator color={fg} /> : <>{icon && <Icon name={icon} size={18} color={fg} />}<Text maxFontSizeMultiplier={1.4} style={[type.heading, { color: fg }]}>{title}</Text></>}
    </Tap>
  );
}
/** Buttons in a page header sit on a round surface. */
const Header = createContext(false);
export function IconButton({ icon, label, onPress, color, soft, disabled }: { icon: IconName; label: string; onPress: () => void; color?: string; soft?: boolean; disabled?: boolean }) {
  const t = useTheme();
  const raised = useContext(Header) || soft;
  return <Tap onPress={onPress} label={label} disabled={disabled} style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: raised ? t.surface : 'transparent' }}><Icon name={icon} size={21} color={color ?? (t.scheme === 'dark' ? t.primary : t.ink2)} /></Tap>;
}
/** Inputs on a card are tinted, so their box stays visible. */
const OnCard = createContext(false);
export function Card({ children, style, pad = true }: { children: ReactNode; style?: StyleProp<ViewStyle>; pad?: boolean }) {
  const t = useTheme();
  return <View style={[{ backgroundColor: t.surface, borderRadius: radius.xl, padding: pad ? 18 : 0, paddingVertical: pad ? 18 : 6, overflow: 'hidden' }, style]}><OnCard.Provider value>{children}</OnCard.Provider></View>;
}
export function Section({ title, action, onAction, children }: { title: string; action?: string; onAction?: () => void; children: ReactNode }) {
  return (
    <View style={{ gap: space.sm }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 32 }}>
        <T v="heading" accessibilityRole="header">{title}</T>
        {action && onAction && <Tap onPress={onAction} label={`${action}: ${title}`} style={{ paddingVertical: 6, paddingLeft: 12 }}><T v="label" tone="primary">{action}</T></Tap>}
      </View>
      {children}
    </View>
  );
}
export function Row({ left, title, subtitle, right, onPress, first, chevron, label, testID, option, selected }: { option?: boolean; selected?: boolean; left?: ReactNode; title: string; subtitle?: string | null; right?: ReactNode; onPress?: () => void; first?: boolean; chevron?: boolean; label?: string; testID?: string }) {
  const t = useTheme();
  const body = (
    <>
      {left}
      <View style={{ flex: 1, minWidth: 0 }}>
        <T lines={2} style={{ ...font.bold }}>{title}</T>
        {!!subtitle && <T v="small" tone="ink3" lines={3}>{subtitle}</T>}
      </View>
      {right}
      {chevron && <Icon name="chevron-forward" size={18} color={t.ink3} />}
    </>
  );
  const style: ViewStyle = { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.md, minHeight: 58 };
  return onPress ? <Tap testID={testID} onPress={onPress} label={label ?? (option ? title : undefined)} role={option ? 'radio' : undefined} selected={selected} style={style}>{body}</Tap> : <View style={style}>{body}</View>;
}
export function Chip({ title, on, onPress, icon, color }: { title: string; on?: boolean; onPress: () => void; icon?: string; color?: string }) {
  const t = useTheme();
  const fill = useContext(OnCard) ? t.sunken : t.surface;
  return (
    <Tap onPress={onPress} label={title} role="radio" selected={!!on} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 42, paddingHorizontal: 14, borderRadius: radius.pill, backgroundColor: on ? t.accent : fill }}>
      {icon && <Icon name={icon} size={16} color={on ? t.onAccent : color ?? t.ink2} />}
      <T v="label" tone={on ? 'onAccent' : 'ink'}>{title}</T>
    </Tap>
  );
}
export function Segmented<V extends string>({ options, value, onChange, label, compact }: { compact?: boolean; options: { value: V; label: string }[]; value: V; onChange: (v: V) => void; label: string }) {
  const t = useTheme();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={{ flexDirection: 'row', backgroundColor: t.sunken, borderRadius: radius.pill, padding: 4 }}>
      <View style={{ flex: 1, flexDirection: 'row' }}>
      <Marker index={options.findIndex((o) => o.value === value)} count={options.length} color={t.accent} radius={radius.pill} />
      {options.map((o) => (
        <Tap key={o.value} role="radio" selected={o.value === value} label={o.label} onPress={() => onChange(o.value)} style={{ flex: 1, minHeight: compact ? 32 : 38, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill }}>
          <T v={compact ? 'tiny' : 'label'} tone={o.value === value ? 'onAccent' : 'ink2'} lines={1}>{o.label}</T>
        </Tap>
      ))}
      </View>
    </View>
  );
}

export function FieldShell({ label, error, hint, children, quiet }: { quiet?: boolean; label: string; error?: string; hint?: string; children: ReactNode }) {
  return (
    <View style={{ gap: 6 }}>
      {!quiet && <T v="label" tone="ink3">{label}</T>}
      {children}
      {error ? <T v="small" tone="negative" accessibilityRole="alert">{error}</T> : hint ? <T v="small" tone="ink3">{hint}</T> : null}
    </View>
  );
}
export function Field({ label, error, hint, style, quiet, ...p }: { /** The placeholder says enough. */ quiet?: boolean; label: string; error?: string; hint?: string } & TextInputProps) {
  const t = useTheme();
  const [focus, setFocus] = useState(false);
  const fill = useContext(OnCard) ? t.sunken : t.surface;
  return (
    <FieldShell quiet={quiet} label={label} error={error} hint={hint}>
      <TextInput {...p} accessibilityLabel={label} placeholderTextColor={t.ink3} maxFontSizeMultiplier={1.5}
        onFocus={(e) => { setFocus(true); p.onFocus?.(e); }} onBlur={(e) => { setFocus(false); p.onBlur?.(e); }}
        style={[type.body, { color: t.ink, backgroundColor: fill, borderRadius: radius.md, borderWidth: 1.5, borderColor: error ? t.negative : focus ? t.primary : 'transparent', paddingHorizontal: 14, paddingVertical: 12, minHeight: 50 }, Platform.OS === 'web' && ({ outlineStyle: 'none' } as object), style, TOUCH]} />
    </FieldShell>
  );
}
/** Browsers on a phone zoom into a field with text smaller than 16 px, and stay zoomed. */
const TOUCH = Platform.OS === 'web' && typeof matchMedia === 'function' && matchMedia('(any-pointer: coarse)').matches ? { fontSize: 16, lineHeight: 22 } : null;
/** Free decimal text. The form parses it with parseAmount, so nothing passes through a float. */
export function AmountField({ symbol, value, onChange, ...p }: { label: string; error?: string; hint?: string; symbol: string; value: string; onChange: (v: string) => void; testID?: string }) {
  return <Field {...p} label={`${p.label} (${symbol.trim()})`} value={value} onChangeText={(v) => onChange(v.replace(/[^\d.,-]/g, ''))} inputMode="decimal" placeholder="0" />;
}
export function Toggle({ label, hint, value, onChange, disabled }: { label: string; hint?: string; value: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, opacity: disabled ? 0.55 : 1 }}>
      {/* The words flip the switch too: the switch alone is a small target for a thumb. */}
      <Pressable focusable={false} accessible={false} disabled={disabled} onPress={() => onChange(!value)} style={{ flex: 1, minHeight: 44, justifyContent: 'center' }}><T style={{ ...font.bold }}>{label}</T>{hint && <T v="small" tone="ink3">{hint}</T>}</Pressable>
      <Switch accessibilityLabel={label} value={value} onValueChange={onChange} disabled={disabled} trackColor={{ true: t.accent, false: t.line }} thumbColor="#FFFFFF" {...(Platform.OS === 'web' ? { activeThumbColor: '#FFFFFF' } : {})} />
    </View>
  );
}

/** Slides up while the shade behind it fades in. */
function Panel({ style, children }: { style: ViewStyle; children: ReactNode }) {
  const still = useReduced();
  const y = useRef(new Animated.Value(still ? 0 : 360)).current;
  useEffect(() => { Animated.timing(y, { toValue: 0, duration: still ? 0 : 300, easing: Easing.out(Easing.cubic), useNativeDriver: NATIVE, isInteraction: false }).start(); }, [y, still]);
  return <Animated.View accessibilityViewIsModal style={[style, { transform: [{ translateY: y }] }]}>{children}</Animated.View>;
}
export function Sheet({ open, onClose, title, about, children }: { open: boolean; onClose: () => void; title: string; about?: string; children: ReactNode }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onClose}>
      <OnCard.Provider value={false}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, justifyContent: 'flex-end' }}>
        <Pressable onPress={onClose} accessibilityLabel="Close" style={[StyleSheet.absoluteFill, { backgroundColor: t.overlay }]} />
        <Panel style={{ backgroundColor: t.bg, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, maxHeight: '88%', width: '100%', maxWidth: 560, alignSelf: 'center', paddingBottom: Math.max(insets.bottom, space.lg) }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: space.xl, paddingRight: space.sm, paddingTop: space.md }}>
            <View style={{ flex: 1 }}><T v="title" accessibilityRole="header">{title}</T>{about && <T v="small" tone="ink3">{about}</T>}</View><IconButton icon="close" label="Close" onPress={onClose} />
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: space.xl, paddingTop: space.md, gap: space.lg }}>{children}</ScrollView>
        </Panel>
      </KeyboardAvoidingView>
      </OnCard.Provider>
    </Modal>
  );
}
export function Confirm({ open, title, message, action, onConfirm, onClose }: { open: boolean; title: string; message: string; action: string; onConfirm: () => void; onClose: () => void }) {
  return <Sheet open={open} onClose={onClose} title={title}><T tone="ink2">{message}</T><Button kind="danger" title={action} onPress={() => { onClose(); onConfirm(); }} /><Button kind="ghost" title="Cancel" onPress={onClose} /></Sheet>;
}

export type Option<V> = { value: V; label: string; detail?: string; icon?: string; color?: string };
export function PickerFace({ text, left, icon, color, onPress, label, error, testID }: { text: string; left?: ReactNode; icon?: string; color?: string; onPress: () => void; label: string; error?: string; testID?: string }) {
  const t = useTheme();
  const fill = useContext(OnCard) ? t.sunken : t.surface;
  return (
    <Tap testID={testID} onPress={onPress} label={`${label}: ${text}`} style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, backgroundColor: fill, borderRadius: radius.md, borderWidth: 1.5, borderColor: error ? t.negative : 'transparent', paddingHorizontal: 14, minHeight: 50 }}>
      {left}{icon && <Icon name={icon} size={18} color={color} />}
      <T style={{ flex: 1 }} lines={1}>{text}</T><Icon name="chevron-down" size={16} />
    </Tap>
  );
}
export function Select<V extends string | null>({ label, value, options, onChange, error, hint, placeholder = 'Choose', testID }: { label: string; value: V; options: Option<V>[]; onChange: (v: V) => void; error?: string; hint?: string; placeholder?: string; testID?: string }) {
  const t = useTheme();
  const [open, setOpen] = useState(false);
  const cur = options.find((o) => o.value === value);
  return (
    <FieldShell label={label} error={error} hint={hint}>
      <PickerFace testID={testID} label={label} error={error} text={cur?.label ?? placeholder} icon={cur?.icon} color={cur?.color} onPress={() => setOpen(true)} />
      <Sheet open={open} onClose={() => setOpen(false)} title={label}>
        <Card pad={false}>
          {options.map((o, i) => <Row key={String(o.value)} option selected={o.value === value} first={i === 0} title={o.label} subtitle={o.detail} left={o.icon ? <Icon name={o.icon} color={o.color} /> : undefined}
            right={o.value === value ? <Icon name="checkmark" color={t.primary} /> : undefined} onPress={() => { onChange(o.value); setOpen(false); }} />)}
        </Card>
      </Sheet>
    </FieldShell>
  );
}

/** One month of days to choose from. */
export function MonthGrid({ month, onMonth, value, onPick, today, min, max, mark, say }: { month: Day; onMonth: (m: Day) => void; value: Day | null; onPick: (d: Day) => void; today: Day; min?: Day; max?: Day; /** Drawn under the number. */ mark?: (d: Day) => ReactNode; /** Added to what a screen reader hears. */ say?: (d: Day) => string }) {
  const t = useTheme();
  const n = daysInMonth(Number(month.slice(0, 4)), Number(month.slice(5, 7)));
  const cells = [...Array(weekday(month)).fill(null), ...Array.from({ length: n }, (_, i) => month.slice(0, 8) + String(i + 1).padStart(2, '0'))] as (Day | null)[];
  while (cells.length % 7) cells.push(null);
  return (
    <>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <IconButton icon="chevron-back" label="Previous month" onPress={() => onMonth(addMonths(month, -1))} />
        <T v="heading">{monthYear(month)}</T>
        <IconButton icon="chevron-forward" label="Next month" onPress={() => onMonth(addMonths(month, 1))} />
      </View>
      <View>
        <View style={{ flexDirection: 'row' }}>{['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => <T key={i} v="tiny" tone="ink3" center style={{ flex: 1, paddingBottom: 6 }}>{d}</T>)}</View>
        {Array.from({ length: cells.length / 7 }, (_, w) => (
          <View key={w} style={{ flexDirection: 'row' }}>
            {cells.slice(w * 7, w * 7 + 7).map((d, i) => d ? (
              <Tap key={i} role="radio" selected={d === value} label={relativeDay(d, today) + (say?.(d) ?? '')} disabled={(!!min && d < min) || (!!max && d > max)} onPress={() => onPick(d)} style={{ flex: 1, height: mark ? 50 : 44, alignItems: 'center', justifyContent: 'center', borderRadius: 14, backgroundColor: d === value ? t.accent : d === today ? t.primarySoft : 'transparent' }}>
                <T tone={d === value ? 'onAccent' : d === today ? 'primary' : 'ink'}>{Number(d.slice(8))}</T>
                {mark?.(d)}
              </Tap>
            ) : <View key={i} style={{ flex: 1 }} />)}
          </View>
        ))}
      </View>
    </>
  );
}
export function DateField({ label, value, onChange, today, error, hint, min, max, optional, testID, tile }: { /** A small tile that names itself, for two side by side. The text stands for no date. */ tile?: string; label: string; value: Day | null; onChange: (d: Day | null) => void; today: Day; error?: string; hint?: string; min?: Day; max?: Day; optional?: boolean; testID?: string }) {
  const t = useTheme();
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(monthStart(value ?? today));
  const fill = useContext(OnCard) ? t.sunken : t.surface;
  const pick = (d: Day | null) => { onChange(d); setOpen(false); };
  const show = () => { setMonth(monthStart(value ?? today)); setOpen(true); };
  const day = value ? `${shortDate(value)}, ${value.slice(0, 4)}` : tile;
  return (
    <FieldShell label={label} error={error} hint={hint} quiet={!!tile}>
      {tile ? <Tap testID={testID} label={`${label}: ${day}`} onPress={show} style={{ gap: 2, paddingHorizontal: 13, paddingVertical: 9, minHeight: 52, justifyContent: 'center', borderRadius: radius.md, backgroundColor: fill }}><T v="tiny" tone="ink3">{label}</T><T v="label" lines={1}>{day}</T></Tap>
        : <PickerFace testID={testID} label={label} error={error} icon="calendar-outline" text={value && isDay(value) ? relativeDay(value, today) : 'No date'} onPress={show} />}
      <Sheet open={open} onClose={() => setOpen(false)} title={label}>
        <MonthGrid month={month} onMonth={setMonth} value={value} onPick={pick} today={today} min={min} max={max} />
        {(!min || min <= today) && (!max || max >= today) && value !== today && <Button kind="soft" title="Today" onPress={() => pick(today)} />}
        {optional && value && <Button kind="ghost" title={tile ?? 'No date'} onPress={() => pick(null)} />}
      </Sheet>
    </FieldShell>
  );
}

export function Progress({ percent, color, label, height = 8 }: { percent: number; color: string; label: string; height?: number }) {
  const t = useTheme();
  const still = useReduced();
  const w = useRef(new Animated.Value(0)).current;
  const to = Math.max(0, Math.min(100, percent));
  useEffect(() => { Animated.timing(w, { toValue: to, duration: still ? 0 : 750, delay: still ? 0 : 150, easing: Easing.out(Easing.cubic), useNativeDriver: false, isInteraction: false }).start(); }, [to, w, still]);
  return (
    <View accessibilityRole="progressbar" accessibilityLabel={label} accessibilityValue={{ min: 0, max: 100, now: to }} style={{ height, borderRadius: height, backgroundColor: t.sunken, overflow: 'hidden' }}>
      <Animated.View style={{ height, borderRadius: height, backgroundColor: color, width: w.interpolate({ inputRange: [0, 100], outputRange: ['0%', '100%'] }) }} />
    </View>
  );
}

export function Empty({ icon, pose, title, body, action, onAction }: { /** The mascot in place of the icon. Not for a page that already shows it. */ pose?: Pose; icon: IconName; title: string; body: string; action?: string; onAction?: () => void }) {
  const t = useTheme();
  const here = useIsFocused();
  return (
    <Card style={{ alignItems: 'center', gap: space.sm, paddingVertical: space.xxl }}>
      {pose ? <Bird size={132} pose={pose} still={!here} /> : <Badge icon={icon} color={t.primary} size={56} />}
      <T v="heading" center>{title}</T><T tone="ink2" center style={{ maxWidth: 300 }}>{body}</T>
      {action && onAction && <Button title={action} onPress={onAction} style={{ marginTop: space.sm }} />}
    </Card>
  );
}
export function Loading({ rows = 4 }: { rows?: number }) {
  const t = useTheme();
  const still = useReduced();
  const o = useRef(new Animated.Value(0.5)).current;
  useEffect(() => {
    if (still) return;
    const a = Animated.loop(Animated.sequence([Animated.timing(o, { toValue: 1, duration: 600, useNativeDriver: false }), Animated.timing(o, { toValue: 0.5, duration: 600, useNativeDriver: false })]));
    a.start();
    return () => a.stop();
  }, [o, still]);
  return <Animated.View accessibilityLabel="Loading" style={{ opacity: o, gap: space.md }}>{Array.from({ length: rows }, (_, i) => <View key={i} style={{ height: i === 0 ? 120 : 64, borderRadius: radius.lg, backgroundColor: t.sunken }} />)}</Animated.View>;
}
export function ErrorState({ error, retry }: { error: Error; retry: () => void }) {
  return (
    <Card style={{ gap: space.md }}>
      <T v="heading" accessibilityRole="alert">This could not load</T>
      <T tone="ink2">Your saved data has not been changed. {error.message}</T>
      <Button kind="soft" title="Try again" onPress={retry} />
    </Card>
  );
}
/** Chooses between loading, error and content so every screen handles all three the same way. */
export function Async<D>({ q, children, rows }: { q: { data?: D; error?: Error; reload: () => void }; children: (d: D) => ReactNode; rows?: number }) {
  if (q.data !== undefined) return <Stagger gap={space.xl}>{children(q.data)}</Stagger>;
  return q.error ? <ErrorState error={q.error} retry={q.reload} /> : <Loading rows={rows} />;
}

export function goBack() { if (router.canGoBack()) router.back(); else router.replace('/'); }
export function Screen({ title, children, back, actions, footer, close, subtitle, bare, floating, centered, scroll = true }: { /** The title sits in the middle, for a page with no buttons on the right. */ centered?: boolean; scroll?: boolean; /** Round buttons and no title, for a page whose first card names it. */ bare?: boolean; floating?: ReactNode; title?: string; subtitle?: string; children: ReactNode; back?: boolean; close?: boolean; actions?: ReactNode; footer?: ReactNode }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const nested = back || close;
  const wide = useWindowDimensions().width >= 1024;
  const page = (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: t.bg }}>
      {nested && (
        <View style={{ paddingTop: insets.top + (wide ? 40 : 6), paddingHorizontal: space.lg, flexDirection: 'row', alignItems: 'center', width: '100%', maxWidth: 640, alignSelf: 'center' }}>
          <IconButton soft icon={close ? 'close' : 'chevron-back'} label={close ? 'Close' : 'Back'} onPress={goBack} />
          <T v="title" accessibilityRole="header" lines={2} center={centered} style={{ flex: 1, marginHorizontal: space.md }}>{bare ? '' : title ?? ''}</T>
          <Header.Provider value><View style={{ flexDirection: 'row', gap: space.sm, minWidth: centered ? 44 : 0 }}>{actions}</View></Header.Provider>
        </View>
      )}
      {/* On an iPhone, a swipe past either end would otherwise drag the whole browser page and leave the list stuck. */}
      <ScrollView testID="page-scroll" style={Platform.OS === 'web' && ({ overscrollBehaviorY: 'contain' } as object)} scrollEnabled={scroll} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: space.lg, paddingTop: nested ? space.md : insets.top + (wide ? 40 : space.md), paddingBottom: footer ? space.xl : nested ? insets.bottom + (floating ? 110 : 32) : insets.bottom + (wide ? 40 : 120), gap: space.xl, width: '100%', maxWidth: wide && !nested ? 1000 : 640, alignSelf: 'center' }}>
        {!nested && title && (
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <View style={{ flex: 1 }}><T v="display" accessibilityRole="header">{title}</T>{subtitle && <T tone="ink2">{subtitle}</T>}</View>
            <View style={{ flexDirection: 'row', gap: space.sm }}>{actions}</View>
          </View>
        )}
        {children}
      </ScrollView>
      {floating && <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, bottom: insets.bottom + 20, paddingHorizontal: space.lg, width: '100%', maxWidth: 640, alignSelf: 'center', alignItems: 'flex-end' }}>{floating}</View>}
      {footer && <View style={{ padding: space.lg, paddingBottom: Math.max(insets.bottom, space.lg), gap: space.sm, width: '100%', maxWidth: 640, alignSelf: 'center' }}>{footer}</View>}
    </KeyboardAvoidingView>
  );
  return nested ? <Page>{page}</Page> : page;
}
export const dueLabel = (d: Day, today: Day) => {
  const n = diffDays(today, d);
  return n < 0 ? `${-n} ${n === -1 ? 'day' : 'days'} overdue` : n === 0 ? 'Due today' : n === 1 ? 'Due tomorrow' : `In ${n} days`;
};
