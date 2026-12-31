import type { Faces } from './fonts';

/** San Francisco is the iPhone's own font: leaving the family out selects it, so nothing is bundled. */
export const files = {};
export const font: Faces = { regular: { fontWeight: '400' }, semi: { fontWeight: '500' }, bold: { fontWeight: '600' }, heavy: { fontWeight: '700' }, black: { fontWeight: '800' } };
/** iOS itself uses SF Pro Text below 20 points and SF Pro Display from 20 up. */
export const big = <F>(f: F): F => f;
