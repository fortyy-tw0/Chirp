import { createContext, useContext } from 'react';

const light = {
  scheme: 'light' as 'light' | 'dark',
  bg: '#FAF8F2', surface: '#FFFFFF', sunken: '#F1EDE2', line: '#E9E4D6', overlay: 'rgba(28,24,10,0.45)',
  ink: '#221F15', ink2: '#57523F', ink3: '#6E6852',
  /** `accent` fills buttons and selections. `primary` is the same yellow made dark enough to read as text; `mark` draws lines and bars. */
  primary: '#7A5200', primarySoft: '#FFF0C2', accent: '#FFCB3D', onAccent: '#2E2100', mark: '#EBA900', markSoft: '#F8E3A6',
  positive: '#1A7341', positiveSoft: '#DFF3E6', negative: '#BC2F35', negativeSoft: '#FBE6E6', warn: '#A34700', warnSoft: '#FDEBDD',
  hero: '#FFE08A', onHero: '#2E2100', onHero2: '#5E4700',
  /** Categorical chart slots, fixed order. Colour belongs to the category, never to its rank. */
  series: ['#257DE0', '#F47230', '#00B894', '#F2A600', '#EE7FAC', '#008A17', '#6A4CE2', '#EC4647'],
  /** Account card tints, matched to the yellow accent and the mascot's green. `cardInk` gives the text color for each. */
  cards: ['#2A5972', '#8D421D', '#1D5E50', '#FFCB3D', '#863C52', '#355E2F', '#5C4A7D', '#534F3E'],
  other: '#8A9BA0',
};
export type Theme = typeof light;
const dark: Theme = {
  ...light, scheme: 'dark',
  bg: '#0D0E0B', surface: '#181914', sunken: '#26271F', line: '#33342A', overlay: 'rgba(0,0,0,0.6)',
  ink: '#F5F3EA', ink2: '#BFBBAB', ink3: '#A19D8C',
  primary: '#FFCE4A', primarySoft: '#3A2F10', mark: '#FFCB3D', markSoft: '#6B5620',
  positive: '#6FD396', positiveSoft: '#153324', negative: '#FF9A9A', negativeSoft: '#3D1E20', warn: '#FFA868', warnSoft: '#3A2413',
  hero: '#2C2410', onHero: '#FFF3CF', onHero2: '#D8C48C',
  series: ['#338CED', '#E76624', '#00A888', '#D28E05', '#E24D8B', '#0AAC23', '#9887EF', '#EB6263'],
  other: '#7D8F94',
};
export const cardInk = (color: number) => (color % 8 === 3 ? '#2E2100' : '#FFFFFF');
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
