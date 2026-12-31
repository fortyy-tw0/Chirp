import { createContext, useContext } from 'react';
import { big, font } from './fonts';

export { big, font };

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
  /** Account card tints, matched to the yellow accent and the mascot's green. */
  cards: ['#2A5972', '#8D421D', '#1D5E50', '#FFCB3D', '#863C52', '#355E2F', '#5C4A7D', '#534F3E'],
  other: '#8A9BA0',
};
export type Theme = typeof light;
/** Neutral black and grey, with no tint, so the yellow is the only color that stands out. */
const dark: Theme = {
  ...light, scheme: 'dark',
  bg: '#121212', surface: '#1E1E1E', sunken: '#2B2B2B', line: '#3B3B3B', overlay: 'rgba(0,0,0,0.6)',
  ink: '#F5F5F5', ink2: '#BFBFBF', ink3: '#A1A1A1',
  primary: '#FFCE4A', primarySoft: '#3A2B12', mark: '#FFCB3D', markSoft: '#6B5226',
  positive: '#6FD396', positiveSoft: '#153324', negative: '#FF9A9A', negativeSoft: '#3D1E20', warn: '#FFA868', warnSoft: '#3A2413',
  hero: '#1B1B1B', onHero: '#FFF3CF', onHero2: '#D8C48C',
  series: ['#338CED', '#E76624', '#00A888', '#D28E05', '#E24D8B', '#0AAC23', '#9887EF', '#EB6263'],
  other: '#8C8C8C',
};
export const themes = { light, dark };
export const ThemeContext = createContext<Theme>(light);
export const useTheme = () => useContext(ThemeContext);

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 28 } as const;
export const radius = { sm: 10, md: 16, lg: 22, xl: 28, pill: 999 } as const;
export const type = {
  hero: { ...big(font.black), fontSize: 32, lineHeight: 38 },
  display: { ...big(font.black), fontSize: 25, lineHeight: 31 },
  title: { ...big(font.black), fontSize: 16, lineHeight: 22 },
  heading: { ...font.heavy, fontSize: 14, lineHeight: 19 },
  body: { ...font.semi, fontSize: 13, lineHeight: 18 },
  label: { ...font.bold, fontSize: 12, lineHeight: 16 },
  small: { ...font.semi, fontSize: 11, lineHeight: 15 },
  tiny: { ...font.semi, fontSize: 10, lineHeight: 13 },
  /** The quiet name above a figure or a chart. */
  caps: { ...font.bold, fontSize: 10.5, lineHeight: 14, letterSpacing: 0.9, textTransform: 'uppercase' },
} as const;
