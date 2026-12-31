import { GlassView, isGlassEffectAPIAvailable, isLiquidGlassAvailable } from 'expo-glass-effect';
import { useId } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useTheme } from './theme';

const GLASS = Platform.OS === 'ios' && isLiquidGlassAvailable() && isGlassEffectAPIAvailable();
const FILL = StyleSheet.absoluteFill;
const EDGE = 24;

/**
 * The glass behind the tab bar. It fills its parent. iOS 26 uses Apple's Liquid Glass. Everywhere else the same look is drawn:
 * a clear tint with a light blur, a sheen from the top left and a thin rim. What is behind shows through in its own color.
 * React Native cannot blur what is behind a view, so Android and older iOS get a more solid tint to keep the labels readable.
 * Keep it beside pressable content, not inside: Liquid Glass stops drawing when a parent fades.
 */
export function Glass({ radius }: { radius: number }) {
  const t = useTheme();
  const id = 'g' + useId().replace(/\W/g, '');
  const dark = t.scheme === 'dark';
  const web = Platform.OS === 'web';
  const fill = dark ? `rgba(20,20,20,${web ? 0.42 : 0.88})` : `rgba(255,255,255,${web ? 0.5 : 0.9})`;
  const rim = dark ? 'rgba(255,255,255,0.16)' : 'rgba(255,255,255,0.8)';
  const shade = dark ? '0 8px 20px rgba(0,0,0,0.35)' : '0 8px 20px rgba(70,50,0,0.12)';
  const shine = `inset 0.5px 1px 1px ${dark ? 'rgba(255,255,255,0.2)' : 'rgba(255,255,255,1)'}, inset -0.5px -0.5px 1px ${dark ? 'rgba(255,255,255,0.1)' : 'rgba(255,255,255,0.7)'}, inset 0 -8px 14px ${dark ? 'rgba(255,255,255,0.03)' : 'rgba(255,255,255,0.2)'}`;
  return (
    <View pointerEvents="none" style={[FILL, { borderRadius: radius, boxShadow: shade }]}>
      <View style={[FILL, { borderRadius: radius, overflow: 'hidden' }]}>
        {/* Browsers blur less along the edge of the blurred area, so it reaches past the bar and is cut back to its shape. */}
        {web && <View style={[{ position: 'absolute', top: -EDGE, right: -EDGE, bottom: -EDGE, left: -EDGE }, { backdropFilter: `blur(7px) saturate(1.6) brightness(${dark ? 0.72 : 1.15})`, clipPath: `inset(${EDGE}px round ${radius}px)` } as object]} />}
        {GLASS ? <GlassView style={[FILL, { borderRadius: radius }]} glassEffectStyle="regular" colorScheme={t.scheme} /> : (
          <View style={[FILL, { borderRadius: radius, backgroundColor: fill, borderWidth: 1, borderColor: rim, boxShadow: shine }]}>
            <Svg style={FILL} width="100%" height="100%">
              <Defs><LinearGradient id={id + 's'} x1="0" y1="0" x2="0.7" y2="1"><Stop offset="0" stopColor="#FFFFFF" stopOpacity={dark ? 0.08 : 0.35} /><Stop offset="0.45" stopColor="#FFFFFF" stopOpacity={0.02} /><Stop offset="1" stopColor="#FFFFFF" stopOpacity={dark ? 0.03 : 0.1} /></LinearGradient></Defs>
              <Rect width="100%" height="100%" fill={`url(#${id}s)`} />
            </Svg>
          </View>
        )}
      </View>
    </View>
  );
}
