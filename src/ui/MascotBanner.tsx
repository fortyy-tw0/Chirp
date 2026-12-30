import type { ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { Bird, type Pose } from './Bird';
import { Tap } from './kit';
import { radius, useTheme } from './theme';

/** An edge to edge scene with the mascot standing in it and a speech bubble beside it. */
export function MascotBanner({ pose, top, children, onPress, label }: { pose: Pose; top?: ReactNode; children: ReactNode; onPress?: () => void; label?: string }) {
  const t = useTheme();
  const small = useWindowDimensions().width < 350;
  const bubble = { backgroundColor: t.surface, borderRadius: radius.lg, padding: small ? 12 : 16, gap: 4 } as const;
  return (
    <View style={{ marginHorizontal: -16, overflow: 'hidden' }}>
      <Fields />
      <View style={{ paddingHorizontal: 16, paddingTop: top ? 14 : 26, gap: 10 }}>
        {top}
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', minHeight: small ? 117 : 146 }}>
          <View style={{ height: small ? 117 : 146, marginLeft: -8, overflow: 'hidden' }}><Bird size={small ? 156 : 194} pose={pose} /></View>
          <View style={{ width: 0, height: 0, marginBottom: 46, borderTopWidth: 9, borderBottomWidth: 9, borderRightWidth: 11, borderTopColor: 'transparent', borderBottomColor: 'transparent', borderRightColor: t.surface }} />
          <View style={{ flex: 1, marginLeft: -1, marginBottom: 14 }}>{onPress ? <Tap onPress={onPress} label={label} style={bubble}>{children}</Tap> : <View style={bubble}>{children}</View>}</View>
        </View>
      </View>
    </View>
  );
}

/** Original artwork: terraced rice fields in the morning, or at dusk in the dark theme. */
function Fields() {
  const t = useTheme();
  const c = t.scheme === 'dark'
    ? { sky: ['#1B2A33', '#6B5A3C', '#C98F3E'], sun: '#FFD36B', cloud: '#8A7752', far: '#3C5147', mid: '#345A3C', near: '#274A30', line: '#7FA35A' }
    : { sky: ['#CDEBF5', '#E7F3E4', '#FFE9AE'], sun: '#FFCB45', cloud: '#FFFFFF', far: '#A9CFAE', mid: '#86BD7C', near: '#5FA262', line: '#D9E48F' };
  return (
    <>
    <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" viewBox="0 0 390 230" preserveAspectRatio="xMidYMax slice" aria-hidden>
      <Defs>
        <LinearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={c.sky[0]} /><Stop offset="0.45" stopColor={c.sky[1]} /><Stop offset="0.8" stopColor={c.sky[2]} /></LinearGradient>
        <RadialGradient id="glow"><Stop offset="0" stopColor={c.sun} stopOpacity={0.75} /><Stop offset="1" stopColor={c.sun} stopOpacity={0} /></RadialGradient>
      </Defs>
      <Rect x={-200} width={790} height={230} fill="url(#sky)" />
      <Circle cx={196} cy={118} r={80} fill="url(#glow)" /><Circle cx={196} cy={118} r={20} fill={c.sun} />
      <G fill={c.cloud} opacity={0.75}><Ellipse cx={300} cy={72} rx={34} ry={7} /><Ellipse cx={322} cy={65} rx={20} ry={7} /><Ellipse cx={60} cy={88} rx={26} ry={5} /></G>
      <Path d="M-200 150 Q-60 90 40 128 T200 122 T330 96 T600 130 V230 H-200Z" fill={c.far} />
      <Path d="M-200 178 Q-40 128 90 158 T270 142 T400 118 T600 150 V230 H-200Z" fill={c.mid} />
      <G fill="none" stroke={c.line} strokeWidth={2} opacity={0.65}><Path d="M230 160 Q300 150 345 134 T480 134" /><Path d="M210 175 Q300 166 355 148 T480 148" /><Path d="M190 190 Q300 182 365 163 T480 164" /></G>
      <Path d="M-200 214 Q-30 176 120 198 T390 190 T600 204 V230 H-200Z" fill={c.near} />
      <G fill="none" stroke={c.line} strokeWidth={2} strokeLinecap="round" opacity={0.7}><Path d="M372 206 q-2 -12 -8 -17 M374 206 q0 -14 2 -21 M376 206 q3 -10 9 -15" /><Path d="M150 212 q-2 -9 -6 -13 M152 212 q0 -10 2 -16 M154 212 q2 -8 7 -11" /></G>
    </Svg>
    <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" aria-hidden>
      <Defs><LinearGradient id="fade" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={t.bg} /><Stop offset="0.12" stopColor={t.bg} stopOpacity={0.88} /><Stop offset="0.5" stopColor={t.bg} stopOpacity={0} /></LinearGradient></Defs>
      <Rect width="100%" height="100%" fill="url(#fade)" />
    </Svg>
    </>
  );
}
