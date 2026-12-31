import { useId } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { type Brand, brandOf, inkOn } from '../core/brands';
import { cardColor, hexOf, isPicked, shades } from '../core/colors';
import type { Account } from '../db/types';
import { LOGOS } from './logos';
import { font, type Theme } from './theme';

/** A bank or e-wallet's logo, edge to edge. The few with no logo on file show their first letters. */
export function BrandMark({ brand, size }: { brand: Brand; size: number }) {
  const logo = LOGOS[brand.id];
  const shape = { width: size, height: size, borderRadius: size * 0.3 };
  if (logo) return <View testID="brand-logo"><Image source={logo} accessibilityLabel={`${brand.name} logo`} style={shape} /></View>;
  const ink = inkOn(brand.color);
  const letters = brand.name.replace(/[^A-Za-z0-9 ]/g, '').split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase();
  return (
    <View testID="brand-logo" style={{ ...shape, overflow: 'hidden', backgroundColor: brand.color }}>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: ink === '#FFFFFF' ? 'rgba(0,0,0,0.22)' : 'rgba(255,255,255,0.4)' }}>
        <Text allowFontScaling={false} style={{ color: ink, ...font.bold, fontSize: size * 0.36, lineHeight: size * 0.5 }}>{letters}</Text>
      </View>
    </View>
  );
}

/** How an account's card looks: the color the person picked, else its bank's own, else one from the theme. */
export function cardLook(t: Theme, a: Account) {
  const brand = brandOf(a);
  const color = cardColor(a);
  const fill = brand && !isPicked(color) ? brand.color : hexOf(color, t.cards);
  return { brand, fill, ink: shades(fill).ink };
}
/** The color behind an account's card. */
export function CardFill({ color, radius }: { color: string; radius: number }) {
  const id = 'c' + useId().replace(/\W/g, '');
  const { from, to } = shades(color);
  return (
    <View pointerEvents="none" testID="account-fill" style={[StyleSheet.absoluteFill, { borderRadius: radius, overflow: 'hidden', backgroundColor: color }]}>
      <Svg width="100%" height="100%" aria-hidden><Defs><LinearGradient id={id} x1={0} y1={0} x2={1} y2={1}><Stop offset={0} stopColor={from} /><Stop offset={1} stopColor={to} /></LinearGradient></Defs><Rect width="100%" height="100%" fill={`url(#${id})`} /></Svg>
    </View>
  );
}
