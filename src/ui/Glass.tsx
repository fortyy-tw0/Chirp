import { GlassView, isGlassEffectAPIAvailable, isLiquidGlassAvailable } from 'expo-glass-effect';
import { useId } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useTheme } from './theme';

const GLASS = Platform.OS === 'ios' && isLiquidGlassAvailable() && isGlassEffectAPIAvailable();
const FILL = StyleSheet.absoluteFill;

/**
 * The glass behind the tab bar. It fills its parent. iOS 26 uses Apple's Liquid Glass. Everywhere else the same look is drawn:
 * a frosted fill, a sheen from the top left and a bright rim.
 * Keep it beside pressable content, not inside: Liquid Glass stops drawing when a parent fades.
 */
export function Glass({ radius }: { radius: number }) {
  const t = useTheme();
  const id = 'g' + useId().replace(/\W/g, '');
  const dark = t.scheme === 'dark';
  const web = Platform.OS === 'web';
  const fill = dark ? 'rgba(28,28,28,0.96)' : 'rgba(255,255,255,0.96)';
  const rim = dark ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.95)';
  const shade = dark ? '0 8px 20px rgba(0,0,0,0.35)' : '0 8px 20px rgba(70,50,0,0.12)';
  const shine = `inset 1px 1.5px 1px ${dark ? 'rgba(255,255,255,0.32)' : 'rgba(255,255,255,1)'}, inset -1px -1px 1px ${dark ? 'rgba(255,255,255,0.14)' : 'rgba(255,255,255,0.7)'}, inset 0 -10px 18px ${dark ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.35)'}`;
  return (
    <View pointerEvents="none" style={[FILL, { borderRadius: radius, boxShadow: shade }]}>
      <View style={[FILL, { borderRadius: radius, overflow: 'hidden' }]}>
        {GLASS ? <GlassView style={[FILL, { borderRadius: radius }]} glassEffectStyle="regular" colorScheme={t.scheme} /> : (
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
