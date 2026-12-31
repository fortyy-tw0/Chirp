import { contrast, inkOn } from './brands';

/** A color is stored as one number: 0 to 7 is a place in the theme's own list, and anything with this bit is a color the person picked, as 0x1RRGGBB. */
const PICKED = 0x1000000;
export const isPicked = (n: number) => n >= PICKED;
export const pickedColor = (hex: string) => PICKED + parseInt(hex.slice(1), 16);
export const hexOf = (n: number, list: readonly string[]) => (isPicked(n) ? '#' + (n - PICKED).toString(16).padStart(6, '0').toUpperCase() : list[n % list.length]);
/** Cash is green until the person picks something else. */
export const CASH_GREEN = pickedColor('#08833A');
/** What an account's card uses. Cash was yellow by default before, and that yellow could not be told from a choice, so it turns green too. */
export const cardColor = (a: { type: string; color: number }) => (a.type === 'cash' && a.color === 3 ? CASH_GREEN : a.color);

/** Reads `#1a2b3c`, `1a2b3c` or `abc`. Null when it is not a color. */
export function readHex(s: string): string | null {
  const x = s.trim().replace(/^#/, '').toUpperCase();
  if (/^[0-9A-F]{6}$/.test(x)) return '#' + x;
  return /^[0-9A-F]{3}$/.test(x) ? '#' + [...x].map((c) => c + c).join('') : null;
}
/** Hue in degrees, saturation and brightness from 0 to 1. */
export type Hsv = [number, number, number];
export function toHsv(hex: string): Hsv {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const top = Math.max(r, g, b), d = top - Math.min(r, g, b);
  const h = !d ? 0 : top === r ? ((g - b) / d + 6) % 6 : top === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, top ? d / top : 0, top];
}
export function toHex([h, s, v]: Hsv): string {
  const part = (n: number) => { const k = (n + h / 60) % 6; return Math.round(255 * (v - v * s * Math.max(0, Math.min(k, 4 - k, 1)))).toString(16).padStart(2, '0'); };
  return `#${part(5)}${part(3)}${part(1)}`.toUpperCase();
}
/** A picked color, lightened or darkened just enough to be seen as a small icon or bar on this surface. */
export function visibleOn(hex: string, surface: string): string {
  let [h, s, v] = toHsv(hex);
  const dark = contrast(surface, '#FFFFFF') > contrast(surface, '#000000');
  for (let i = 0; i < 40 && contrast(toHex([h, s, v]), surface) < 2; i++) {
    if (!dark) v = Math.max(0, v - 0.05);
    else if (v < 1) v = Math.min(1, v + 0.05);
    else s = Math.max(0, s - 0.05);
  }
  return toHex([h, s, v]);
}
const mix = (hex: string, to: 0 | 255, part: number) => '#' + [1, 3, 5].map((i) => { const x = parseInt(hex.slice(i, i + 2), 16); return Math.round(x + (to - x) * part).toString(16).padStart(2, '0'); }).join('').toUpperCase();
/** A card's soft diagonal shade, from light at the top left to deep at the bottom right, and the text color that can be read on all of it. */
export function shades(hex: string): { from: string; to: string; ink: string } {
  const ink = inkOn(hex);
  const white = ink === '#FFFFFF';
  // The end nearer to the text's own color moves only as far as the text stays readable.
  const near = (to: 0 | 255, most: number) => { let c = hex; for (let p = 0.02; p <= most; p += 0.02) { const next = mix(hex, to, p); if (contrast(next, ink) < 4.5) break; c = next; } return c; };
  return { ink, from: white ? near(255, 0.16) : mix(hex, 255, 0.3), to: white ? mix(hex, 0, 0.3) : near(0, 0.16) };
}
