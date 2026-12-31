import { useId, useState } from 'react';
import { type LayoutChangeEvent, Pressable, View } from 'react-native';
import Svg, { Circle, Defs, G, Line, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { ticks } from '../core/analytics';
import { type Day, monthName, shortDate } from '../core/dates';
import { currency, formatCompact } from '../core/money';
import { Money, T } from './kit';
import { Grow, Reveal, SpinIn } from './motion';
import { space, useTheme } from './theme';

/** Charts receive integers and only turn them into pixels here. */
function useWidth(): [number, (e: LayoutChangeEvent) => void] {
  const [w, set] = useState(0);
  return [w, (e) => set(Math.round(e.nativeEvent.layout.width))];
}
const topRounded = (x: number, y: number, w: number, h: number) => {
  const r = Math.min(4, w / 2, h);
  return `M${x} ${y + h}V${y + r}Q${x} ${y} ${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${y + h}Z`;
};

export type DonutSlice = { key: string; label: string; value: number; share: number; color: string };
export function Donut({ slices, size = 132, code, total }: { slices: DonutSlice[]; size?: number; code: string; total: number }) {
  const t = useTheme();
  const stroke = 16;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const sum = slices.reduce((a, s) => a + s.value, 0) || 1;
  let at = 0;
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={`Spending by category. ${slices.map((s) => `${s.label} ${s.share}%`).join(', ')}`} style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <SpinIn style={{ position: 'absolute' }}><Svg width={size} height={size}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={t.sunken} strokeWidth={stroke} fill="none" />
        <G rotation={-90} origin={`${size / 2}, ${size / 2}`}>
          {slices.map((s) => {
            const len = (s.value / sum) * c;
            const gap = slices.length > 1 ? 2 : 0;
            const el = <Circle key={s.key} cx={size / 2} cy={size / 2} r={r} stroke={s.color} strokeWidth={stroke} fill="none" strokeDasharray={`${Math.max(1, len - gap)} ${c}`} strokeDashoffset={-at} />;
            at += len;
            return el;
          })}
        </G>
      </Svg></SpinIn>
      <T v="tiny" tone="ink3">Spent</T>
      <Money value={total} code={code} trim v="heading" style={{ maxWidth: size - stroke * 2 - 12 }} />
    </View>
  );
}

export type Bar = { key: string; label: string; full: string; value: number };
/** One series, so it needs no legend. Tap or hover a bar to read it. */
export function BarChart({ bars, code, height = 120, highlight, every = 1 }: { bars: Bar[]; code: string; height?: number; highlight?: string; every?: number }) {
  const t = useTheme();
  const [w, onLayout] = useWidth();
  const [sel, setSel] = useState<string | null>(null);
  const max = Math.max(...bars.map((b) => b.value), 1);
  const slot = w / Math.max(1, bars.length);
  const bw = Math.max(3, Math.min(26, slot - Math.max(2, slot * 0.35)));
  const cur = bars.find((b) => b.key === (sel ?? highlight));
  return (
    <View onLayout={onLayout} style={{ gap: 6 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', minHeight: 20 }}>
        <T v="small" tone="ink2">{cur?.full ?? 'Tap a bar for details'}</T>{cur && <Money value={cur.value} code={code} v="small" />}
      </View>
      {w > 0 && (
        <View style={{ height, flexDirection: 'row' }}>
          <Grow style={{ position: 'absolute' }}><Svg width={w} height={height}>
            <Line x1={0} x2={w} y1={height - 0.5} y2={height - 0.5} stroke={t.line} />
            {bars.map((b, i) => {
              const h = b.value > 0 ? Math.max(2, (b.value / max) * (height - 6)) : 0;
              return h ? <Path key={b.key} d={topRounded(i * slot + (slot - bw) / 2, height - h, bw, h)} fill={b.key === cur?.key ? t.mark : t.markSoft} /> : null;
            })}
          </Svg></Grow>
          {bars.map((b) => <Pressable key={b.key} onPress={() => setSel(b.key)} onHoverIn={() => setSel(b.key)} accessibilityRole="button" accessibilityLabel={`${b.full}, ${formatCompact(b.value, code)}`} style={{ flex: 1 }} />)}
        </View>
      )}
      <View style={{ flexDirection: 'row' }}>{bars.map((b, i) => <View key={b.key} style={{ flex: 1, alignItems: 'center' }}>{i % every === 0 && <View style={{ width: 44, alignItems: 'center' }}><T v="tiny" tone="ink3" lines={1}>{b.label}</T></View>}</View>)}</View>
    </View>
  );
}

export function FlowBars({ months, code }: { months: { month: Day; income: number; expense: number; net: number }[]; code: string }) {
  const t = useTheme();
  const [w, onLayout] = useWidth();
  const [sel, setSel] = useState(months.length - 1);
  const height = 140;
  const max = Math.max(...months.flatMap((m) => [m.income, m.expense]), 1);
  const slot = w / months.length;
  const bw = Math.min(16, slot / 2 - 4);
  const cur = months[Math.min(sel, months.length - 1)];
  const inColor = t.series[0], outColor = t.series[1];
  return (
    <View onLayout={onLayout} style={{ gap: space.sm }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.lg }}>
        {([['Income', inColor, cur.income], ['Spending', outColor, cur.expense]] as const).map(([l, c, v]) => (
          <View key={l} style={{ gap: 2 }}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><View style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: c }} /><T v="small" tone="ink2">{l}, {monthName(cur.month, true)}</T></View><Money value={v} code={code} trim /></View>
        ))}
      </View>
      {w > 0 && (
        <View style={{ height, flexDirection: 'row' }}>
          <Grow style={{ position: 'absolute' }}><Svg width={w} height={height}>
            {months.map((m, i) => {
              const x = i * slot + slot / 2;
              const h = (v: number) => (v > 0 ? Math.max(2, (v / max) * (height - 6)) : 0);
              return <G key={m.month} opacity={i === sel ? 1 : 0.5}>{m.income > 0 && <Path d={topRounded(x - bw - 1, height - h(m.income), bw, h(m.income))} fill={inColor} />}{m.expense > 0 && <Path d={topRounded(x + 1, height - h(m.expense), bw, h(m.expense))} fill={outColor} />}</G>;
            })}
            <Line x1={0} x2={w} y1={height - 0.5} y2={height - 0.5} stroke={t.line} />
          </Svg></Grow>
          {months.map((m, i) => <Pressable key={m.month} onPress={() => setSel(i)} onHoverIn={() => setSel(i)} accessibilityRole="button" accessibilityLabel={`${monthName(m.month)}: income ${formatCompact(m.income, code)}, spending ${formatCompact(m.expense, code)}`} style={{ flex: 1 }} />)}
        </View>
      )}
      <View style={{ flexDirection: 'row' }}>{months.map((m, i) => <View key={m.month} style={{ flex: 1, alignItems: 'center' }}><T v="tiny" tone={i === sel ? 'ink' : 'ink3'}>{monthName(m.month, true)}</T></View>)}</View>
    </View>
  );
}

/** Line with a zero baseline when the balance dips below it. Drag or tap to read a day. */
export function LineChart({ points, code, label, height = 150 }: { points: { date: Day; value: number }[]; code: string; label: string; height?: number }) {
  const t = useTheme();
  const [w, onLayout] = useWidth();
  const [sel, setSel] = useState<number | null>(null);
  if (points.length < 2) return <T tone="ink2">Not enough history yet.</T>;
  const vals = points.map((p) => p.value);
  let lo = Math.min(...vals), hi = Math.max(...vals);
  if (lo < 0 && hi < 0) hi = 0;
  if (hi === lo) { hi += 1; lo -= 1; }
  const x = (i: number) => 6 + (i / (points.length - 1)) * (w - 12);
  const y = (v: number) => 8 + (1 - (v - lo) / (hi - lo)) * (height - 16);
  const line = points.map((p, i) => (i === 0 ? `M${x(0)} ${y(p.value)}` : `L${x(i)} ${y(p.value)}`)).join('');
  const i = sel ?? points.length - 1;
  const cur = points[Math.min(i, points.length - 1)];
  const move = (px: number) => setSel(Math.max(0, Math.min(points.length - 1, Math.round(((px - 6) / (w - 12)) * (points.length - 1)))));
  return (
    <View onLayout={onLayout} style={{ gap: 6 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><T v="small" tone="ink2">{shortDate(cur.date)}, {cur.date.slice(0, 4)}</T><Money value={cur.value} code={code} v="small" /></View>
      {w > 0 && (
        <View accessible accessibilityRole="image" accessibilityLabel={`${label}. From ${formatCompact(vals[0], code)} to ${formatCompact(vals[vals.length - 1], code)}. Lowest ${formatCompact(Math.min(...vals), code)}.`}
          onStartShouldSetResponder={() => true} onMoveShouldSetResponder={() => true} onResponderGrant={(e) => move(e.nativeEvent.locationX)} onResponderMove={(e) => move(e.nativeEvent.locationX)}>
          <View pointerEvents="none">
            <Reveal><Svg width={w} height={height}>
              {lo < 0 && <Line x1={0} x2={w} y1={y(0)} y2={y(0)} stroke={t.negative} strokeDasharray="4 4" />}
              <Path d={line} stroke={t.mark} strokeWidth={2} fill="none" strokeLinejoin="round" />
              <Rect x={x(i) - 0.5} y={0} width={1} height={height} fill={t.line} />
              <Circle cx={x(i)} cy={y(cur.value)} r={5} fill={t.mark} stroke={t.surface} strokeWidth={2} />
            </Svg></Reveal>
          </View>
        </View>
      )}
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><T v="tiny" tone="ink3">{shortDate(points[0].date)}</T><T v="tiny" tone="ink3">Low {formatCompact(Math.min(...vals), code)}, high {formatCompact(Math.max(...vals), code)}</T><T v="tiny" tone="ink3">{shortDate(points[points.length - 1].date)}</T></View>
    </View>
  );
}

/** What planned items add up to, day by day, against a dotted zero. Drag, tap or hover to read a day. */
export function FlowChart({ points, code, height = 190 }: { points: { date: Day; value: number; balance: number }[]; code: string; height?: number }) {
  const t = useTheme();
  const fill = 'f' + useId().replace(/\W/g, '');
  const [w, onLayout] = useWidth();
  const [sel, setSel] = useState<number | null>(null);
  const unit = 10 ** currency(code).exponent;
  const vals = points.map((p) => p.value), n = points.length - 1;
  const lo = Math.min(0, ...vals), hi = Math.max(0, ...vals, lo + unit);
  const AXIS = 48, wide = Math.max(1, w - AXIS);
  const x = (i: number) => (i / n) * wide;
  const y = (v: number) => 8 + (1 - (v - lo) / (hi - lo)) * (height - 16);
  const line = points.map((p, i) => `${i ? 'L' : 'M'}${x(i)} ${y(p.value)}`).join('');
  const rows = ticks(lo, hi, unit);
  const step = Math.max(1, Math.round(n / 4));
  const cols = points.map((_, i) => i).filter((i) => i % step === 0 && (n - i) / n > 0.16);
  const cur = sel === null ? null : points[Math.min(sel, n)];
  const read = (px: number) => setSel(Math.max(0, Math.min(n, Math.round((px / wide) * n))));
  const hover = { onPointerMove: (e: { nativeEvent: { offsetX?: number; pointerType?: string } }) => { if (e.nativeEvent.pointerType === 'mouse') read(e.nativeEvent.offsetX ?? 0); }, onPointerLeave: () => setSel(null) };
  return (
    <View onLayout={onLayout}>
      {w > 0 && (
        <View testID="flow-chart" accessible accessibilityRole="image" accessibilityLabel={`Planned money in and out. ${shortDate(points[0].date)} ${formatCompact(vals[0], code)}, lowest ${formatCompact(Math.min(...vals), code)}, ${shortDate(points[n].date)} ${formatCompact(vals[n], code)}.`} style={{ height: height + 20 }}
          onStartShouldSetResponder={() => true} onMoveShouldSetResponder={() => true} onResponderGrant={(e) => read(e.nativeEvent.locationX)} onResponderMove={(e) => read(e.nativeEvent.locationX)} {...hover}>
          <View pointerEvents="none" style={{ height: height + 20 }}>
            {cols.map((i) => <T key={i} v="tiny" tone="ink3" style={{ position: 'absolute', left: x(i) + 5, top: height + 4 }}>{shortDate(points[i].date)}</T>)}
            {rows.map((v) => <T key={v} v="tiny" tone="ink3" lines={1} style={{ position: 'absolute', right: 0, top: y(v) - 7 }}>{formatCompact(v, code)}</T>)}
            <Svg width={w} height={height + 20} style={{ position: 'absolute' }}>
              {cols.map((i) => <Line key={i} x1={x(i) + 0.5} x2={x(i) + 0.5} y1={0} y2={height + 18} stroke={t.line} />)}
              {rows.map((v) => <Line key={v} x1={0} x2={wide} y1={y(v)} y2={y(v)} stroke={v ? t.line : t.ink3} strokeDasharray={v ? undefined : '2 4'} />)}
            </Svg>
            <Reveal><Svg width={w} height={height}>
              <Defs><LinearGradient id={fill} x1={0} y1={0} x2={0} y2={1}><Stop offset={0} stopColor={t.mark} stopOpacity={0.3} /><Stop offset={1} stopColor={t.mark} stopOpacity={0} /></LinearGradient></Defs>
              <Path d={`${line}V${height}H0Z`} fill={`url(#${fill})`} />
              <Path d={line} stroke={t.mark} strokeWidth={2} fill="none" strokeLinejoin="round" strokeLinecap="round" />
              {cur && <><Line x1={x(sel!)} x2={x(sel!)} y1={0} y2={height} stroke={t.ink3} /><Circle cx={Math.max(5, x(sel!))} cy={y(cur.value)} r={5} fill={t.mark} stroke={t.surface} strokeWidth={2} /></>}
            </Svg></Reveal>
            {cur && (
              <View testID="flow-reading" style={{ position: 'absolute', top: y(cur.value) > height / 2 ? 0 : height - 58, left: Math.max(0, Math.min(w - 132, x(sel!) - 66)), width: 132, paddingHorizontal: 10, paddingVertical: 7, borderRadius: 12, backgroundColor: t.sunken, borderWidth: 1, borderColor: t.line }}>
                <T v="tiny" tone="ink3">{shortDate(cur.date)}</T><Money value={cur.value} code={code} v="small" sign /><T v="tiny" tone="ink2">Balance {formatCompact(cur.balance, code)}</T>
              </View>
            )}
          </View>
        </View>
      )}
    </View>
  );
}
