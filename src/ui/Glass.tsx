import { GlassView, isGlassEffectAPIAvailable, isLiquidGlassAvailable } from 'expo-glass-effect';
import { useId } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';
import { useTheme } from './theme';

const NATIVE = Platform.OS === 'ios' && isLiquidGlassAvailable() && isGlassEffectAPIAvailable();
const FILL = StyleSheet.absoluteFill;

/**
 * A glass background that fills its parent. iOS 26 uses Apple's Liquid Glass. Everywhere else the same look is drawn:
 * a frosted fill, a sheen from the top left and a bright rim. With `color`, soft light in that color glows through it.
 * Keep it beside pressable content, not inside: Liquid Glass stops drawing when a parent fades.
 */
export function Glass({ radius, color }: { radius: number; color?: string }) {
  const t = useTheme();
  const id = 'g' + useId().replace(/\W/g, '');
  const dark = t.scheme === 'dark';
  const web = Platform.OS === 'web';
  const fill = color ? (dark ? 'rgba(20,21,16,0.30)' : 'rgba(255,255,255,0.30)') : dark ? 'rgba(27,28,22,0.96)' : 'rgba(255,255,255,0.96)';
  const rim = dark ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.95)';
  const shade = dark ? '0 8px 20px rgba(0,0,0,0.35)' : '0 8px 20px rgba(70,50,0,0.12)';
  const shine = `inset 1px 1.5px 1px ${dark ? 'rgba(255,255,255,0.32)' : 'rgba(255,255,255,1)'}, inset -1px -1px 1px ${dark ? 'rgba(255,255,255,0.14)' : 'rgba(255,255,255,0.7)'}, inset 0 -10px 18px ${dark ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.35)'}`;
  return (
    <View pointerEvents="none" style={[FILL, { borderRadius: radius, boxShadow: shade }]}>
      <View style={[FILL, { borderRadius: radius, overflow: 'hidden', backgroundColor: color ? t.surface : 'transparent' }]}>
        {color && (
          <Svg style={FILL} width="100%" height="100%">
            <Defs>
              <RadialGradient id={id + 'a'}><Stop offset="0" stopColor={color} stopOpacity={dark ? 0.95 : 0.62} /><Stop offset="1" stopColor={color} stopOpacity={0} /></RadialGradient>
              <RadialGradient id={id + 'b'}><Stop offset="0" stopColor={t.accent} stopOpacity={dark ? 0.3 : 0.5} /><Stop offset="1" stopColor={t.accent} stopOpacity={0} /></RadialGradient>
            </Defs>
            <Rect width="100%" height="100%" fill={color} fillOpacity={dark ? 0.42 : 0.2} />
            <Circle cx="92%" cy="88%" r="75%" fill={`url(#${id}a)`} />
            <Circle cx="8%" cy="108%" r="42%" fill={`url(#${id}b)`} />
          </Svg>
        )}
        {NATIVE ? <GlassView style={[FILL, { borderRadius: radius }]} glassEffectStyle={color ? 'clear' : 'regular'} colorScheme={t.scheme} /> : (
          <View style={[FILL, { borderRadius: radius, backgroundColor: fill, borderWidth: 1, borderColor: rim, boxShadow: shine }, web && ({ backdropFilter: 'blur(18px) saturate(1.7)' } as object)]}>
            <Svg style={FILL} width="100%" height="100%">
              <Defs><LinearGradient id={id + 's'} x1="0" y1="0" x2="0.7" y2="1"><Stop offset="0" stopColor="#FFFFFF" stopOpacity={dark ? 0.14 : 0.6} /><Stop offset="0.45" stopColor="#FFFFFF" stopOpacity={0.02} /><Stop offset="1" stopColor="#FFFFFF" stopOpacity={dark ? 0.04 : 0.15} /></LinearGradient></Defs>
              <Rect width="100%" height="100%" fill={`url(#${id}s)`} />
            </Svg>
          </View>
        )}
      </View>
    </View>
  );
}
