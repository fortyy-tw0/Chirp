import { createContext, useContext } from 'react';

const light = {
  scheme: 'light' as 'light' | 'dark',
  bg: '#F5F8F8', surface: '#FFFFFF', sunken: '#EAF0F0', line: '#DFE7E8', overlay: 'rgba(10,26,30,0.45)',
  ink: '#12262B', ink2: '#465A60', ink3: '#5F7278',
  primary: '#17666F', onPrimary: '#FFFFFF', primarySoft: '#DCEEEE', accent: '#F5B83D', onAccent: '#3A2700',
  positive: '#1A7341', positiveSoft: '#DFF3E6', negative: '#BC2F35', negativeSoft: '#FBE6E6', warn: '#8A5700', warnSoft: '#FCF0D6',
  hero: '#17666F', onHero: '#FFFFFF', onHero2: '#CBE5E6',
  /** Categorical chart slots, fixed order. Colour belongs to the category, never to its rank. */
  series: ['#257DE0', '#F47230', '#00B894', '#F2A600', '#EE7FAC', '#008A17', '#6A4CE2', '#EC4647'],
  /** Account card fills. All carry white text at 4.5:1 or better. */
  cards: ['#1F5FB4', '#B2471B', '#0B7A68', '#8A5A00', '#AD3A72', '#2F6E31', '#5B45B8', '#44575D'],
  other: '#8A9BA0',
};
export type Theme = typeof light;
const dark: Theme = {
  ...light, scheme: 'dark',
  bg: '#0C1416', surface: '#152023', sunken: '#1F2D31', line: '#2A3A3F', overlay: 'rgba(0,0,0,0.6)',
  ink: '#ECF3F3', ink2: '#B0C0C3', ink3: '#94A6AA',
  primary: '#62C6CB', onPrimary: '#05282B', primarySoft: '#17383C', accent: '#F5B83D',
  positive: '#6FD396', positiveSoft: '#153324', negative: '#FF9A9A', negativeSoft: '#3D1E20', warn: '#F2C464', warnSoft: '#372A11',
  hero: '#12474E',
  series: ['#338CED', '#E76624', '#00A888', '#D28E05', '#E24D8B', '#0AAC23', '#9887EF', '#EB6263'],
  other: '#7D8F94',
};
export const themes = { light, dark };
export const ThemeContext = createContext<Theme>(light);
export const useTheme = () => useContext(ThemeContext);

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 28 } as const;
export const radius = { sm: 10, md: 14, lg: 20, xl: 28, pill: 999 } as const;
export const font = { regular: 'Nunito_500Medium', semi: 'Nunito_600SemiBold', bold: 'Nunito_700Bold', heavy: 'Nunito_800ExtraBold' } as const;
export const type = {
  hero: { fontFamily: font.heavy, fontSize: 40, lineHeight: 48 },
  display: { fontFamily: font.heavy, fontSize: 28, lineHeight: 34 },
  title: { fontFamily: font.heavy, fontSize: 20, lineHeight: 26 },
  heading: { fontFamily: font.bold, fontSize: 17, lineHeight: 23 },
  body: { fontFamily: font.semi, fontSize: 15, lineHeight: 21 },
  label: { fontFamily: font.bold, fontSize: 13, lineHeight: 18 },
  small: { fontFamily: font.semi, fontSize: 13, lineHeight: 18 },
  tiny: { fontFamily: font.bold, fontSize: 11, lineHeight: 15 },
} as const;
