import type { Faces } from './fonts';

/** San Francisco is the iPhone's own font: leaving the family out selects it, so nothing is bundled. */
export const files = {};
export const font: Faces = { regular: { fontWeight: '400' }, semi: { fontWeight: '500' }, bold: { fontWeight: '600' }, heavy: { fontWeight: '700' } };
