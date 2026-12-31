import { Image, Text, View } from 'react-native';
import { type Brand, brandOf, inkOn } from '../core/brands';
import type { Account } from '../db/types';
import { LOGOS } from './logos';
import { cardInk, font, type Theme } from './theme';

/** A bank or e-wallet's logo on a white tile. The few with no logo on file show their first letters. */
export function BrandMark({ brand, size }: { brand: Brand; size: number }) {
  const logo = LOGOS[brand.id];
  return (
    <View testID="brand-logo" style={{ width: size, height: size, borderRadius: size * 0.3, overflow: 'hidden', backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' }}>
      {logo ? <Image source={logo} accessibilityLabel={`${brand.name} logo`} resizeMode="contain" style={{ width: size, height: size }} />
        : <Text allowFontScaling={false} style={{ color: inkOn(brand.color) === '#FFFFFF' ? brand.color : '#141414', ...font.bold, fontSize: size * 0.36, lineHeight: size * 0.5 }}>{brand.name.replace(/[^A-Za-z0-9 ]/g, '').split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase()}</Text>}
    </View>
  );
}

/** How an account's card looks: its bank's color and logo, or the color the person picked. */
export function cardLook(t: Theme, a: Account) {
  const brand = brandOf(a);
  return brand ? { brand, fill: brand.color, ink: inkOn(brand.color) } : { brand, fill: t.cards[a.color % 8], ink: cardInk(a.color) };
}
