import { GlassView, isGlassEffectAPIAvailable, isLiquidGlassAvailable } from 'expo-glass-effect';
import { useId } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { useTheme } from './theme';

export const GLASS = Platform.OS === 'ios' && isLiquidGlassAvailable() && isGlassEffectAPIAvailable();
const FILL = StyleSheet.absoluteFill;

/** Blends a hex color toward another by `by`, 0 to 1. */
const mix = (a: string, b: string, by: number) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - by) + parseInt(b.slice(i, i + 2), 16) * by).toString(16).padStart(2, '0')).join('');

/**
 * A glass background that fills its parent. iOS 26 uses Apple's Liquid Glass. Everywhere else the same look is drawn:
 * a frosted fill, a sheen from the top left and a bright rim. With `color` it is richly tinted glass, close to solid, so text stays clear.
 * Keep it beside pressable content, not inside: Liquid Glass stops drawing when a parent fades.
 */
export function Glass({ radius, color }: { radius: number; color?: string }) {
  const t = useTheme();
  const id = 'g' + useId().replace(/\W/g, '');
  const dark = t.scheme === 'dark';
  const web = Platform.OS === 'web';
  const fill = color ? 'transparent' : dark ? 'rgba(28,28,28,0.96)' : 'rgba(255,255,255,0.96)';
  const rim = color ? 'rgba(255,255,255,0.38)' : dark ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.95)';
  const shade = dark ? '0 8px 20px rgba(0,0,0,0.35)' : '0 8px 20px rgba(70,50,0,0.12)';
  const shine = color ? 'inset 1.5px 1.5px 1px rgba(255,255,255,0.55), inset -1px -1px 1px rgba(255,255,255,0.28), inset 0 -12px 20px rgba(0,0,0,0.10), inset 0 10px 18px rgba(255,255,255,0.10)' : `inset 1px 1.5px 1px ${dark ? 'rgba(255,255,255,0.32)' : 'rgba(255,255,255,1)'}, inset -1px -1px 1px ${dark ? 'rgba(255,255,255,0.14)' : 'rgba(255,255,255,0.7)'}, inset 0 -10px 18px ${dark ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.35)'}`;
  return (
    <View pointerEvents="none" style={[FILL, { borderRadius: radius, boxShadow: shade }]}>
      <View style={[FILL, { borderRadius: radius, overflow: 'hidden', backgroundColor: color ? t.surface : 'transparent' }]}>
        {color && (
          <Svg style={FILL} width="100%" height="100%">
            <Defs>
              <LinearGradient id={id + 'a'} x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor={mix(color, '#FFFFFF', 0.1)} /><Stop offset="0.5" stopColor={color} /><Stop offset="1" stopColor={mix(color, '#1A1400', 0.16)} /></LinearGradient>
              <RadialGradient id={id + 'b'}><Stop offset="0" stopColor={mix(color, '#FFFFFF', 0.45)} stopOpacity={0.5} /><Stop offset="1" stopColor={color} stopOpacity={0} /></RadialGradient>
            </Defs>
            <Rect width="100%" height="100%" fill={`url(#${id}a)`} fillOpacity={0.96} />
            <Circle cx="96%" cy="46%" r="42%" fill={`url(#${id}b)`} />
            <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none"><Path d="M52 0 H72 L30 100 H10Z M78 0 H83 L41 100 H36Z" fill="#FFFFFF" fillOpacity={0.07} /></Svg>
          </Svg>
        )}
        {GLASS ? <GlassView style={[FILL, { borderRadius: radius }]} glassEffectStyle="regular" tintColor={color && color + 'B3'} colorScheme={t.scheme} /> : (
          <View style={[FILL, { borderRadius: radius, backgroundColor: fill, borderWidth: 1, borderColor: rim, boxShadow: shine }, web && !color && ({ backdropFilter: 'blur(18px) saturate(1.7)' } as object)]}>
            <Svg style={FILL} width="100%" height="100%">
              <Defs><LinearGradient id={id + 's'} x1="0" y1="0" x2="0.7" y2="1"><Stop offset="0" stopColor="#FFFFFF" stopOpacity={color ? 0.12 : dark ? 0.14 : 0.6} /><Stop offset="0.45" stopColor="#FFFFFF" stopOpacity={0.02} /><Stop offset="1" stopColor="#FFFFFF" stopOpacity={color || dark ? 0.04 : 0.15} /></LinearGradient></Defs>
              <Rect width="100%" height="100%" fill={`url(#${id}s)`} />
            </Svg>
          </View>
        )}
      </View>
    </View>
  );
}
