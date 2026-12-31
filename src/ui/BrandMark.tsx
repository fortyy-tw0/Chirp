import { Image, Text, View } from 'react-native';
import { type Brand, brandOf, inkOn } from '../core/brands';
import type { Account } from '../db/types';
import { LOGOS } from './logos';
import { cardInk, font, type Theme } from './theme';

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

/** How an account's card looks: its bank's color and logo, or the color the person picked. */
export function cardLook(t: Theme, a: Account) {
  const brand = brandOf(a);
  return brand ? { brand, fill: brand.color, ink: inkOn(brand.color) } : { brand, fill: t.cards[a.color % 8], ink: cardInk(a.color) };
}
