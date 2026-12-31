import type { ReactNode } from 'react';
import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';

/** Original artwork. Every item is drawn around its own centre, then placed on the mascot by the pose's fit. */
export type Pose = 'logo' | 'wave' | 'think' | 'smile' | 'cheer' | 'hello' | 'look' | 'content' | 'run' | 'tired' | 'write';
export type Slot = 'head' | 'eyes' | 'neck';
/** What people can dress now. Neck items are switched off for the meantime: add 'neck' back to offer them again. */
export const SLOTS: Slot[] = ['head', 'eyes'];
export type Wear = Partial<Record<Slot, string>>;
/** Measured on the artwork, in hundredths of its height. `flip` is a pose that faces left, measured from its right edge. A `far` lens with no radius is only where the bridge ends: the magnifying glass is already over that eye. */
type Fit = { width: number; flip?: boolean; top: [number, number]; brim: [number, number]; tilt: number; scale: number; near: [number, number, number]; far: [number, number, number]; temple: [number, number]; knot: [number, number] };
export const FITS: Record<Pose, Fit> = {
  logo: { width: 92.5, top: [37, 9.5], brim: [38, 17], tilt: -16, scale: 1.1, near: [31, 34.8, 7.8], far: [53.6, 28, 6.8], temple: [13, 33], knot: [49, 58.5] },
  wave: { width: 79.7, top: [32, 9.5], brim: [33, 17], tilt: -14, scale: 1, near: [27.3, 31.2, 6.7], far: [47.4, 27.8, 5.9], temple: [11, 31], knot: [42, 55.5] },
  think: { width: 63.1, top: [30, 9.5], brim: [31, 17], tilt: -15, scale: 1, near: [28.5, 33, 6.8], far: [47.4, 27, 5.9], temple: [9.5, 32], knot: [40.5, 56] },
  smile: { width: 64.9, top: [30, 9.5], brim: [31, 17], tilt: -14, scale: 1, near: [29, 32.6, 6.8], far: [49.4, 28, 5.9], temple: [10.5, 31.5], knot: [42.5, 55] },
  cheer: { width: 84.9, flip: true, top: [40, 9.5], brim: [40, 17], tilt: -13, scale: 1, near: [34.9, 32, 6.8], far: [54.9, 28.8, 5.9], temple: [18.2, 31.5], knot: [47.5, 56] },
  hello: { width: 91.4, top: [41, 9.5], brim: [41, 17], tilt: -6, scale: 1.05, near: [30.3, 31, 6.9], far: [52.6, 27.6, 6.9], temple: [18, 32], knot: [45, 54] },
  look: { width: 83.5, flip: true, top: [39, 9.5], brim: [38.5, 16], tilt: -4, scale: 1.05, near: [35.3, 32, 7.2], far: [48.6, 33, 0], temple: [14.8, 32], knot: [43, 53] },
  content: { width: 65.9, top: [33.4, 9.5], brim: [33.4, 17], tilt: 0, scale: 1.1, near: [21.2, 31.6, 7], far: [45.4, 31.6, 7], temple: [7.5, 32], knot: [33.4, 54] },
  run: { width: 90.2, top: [53.5, 9.5], brim: [53.5, 17], tilt: 2, scale: 1.05, near: [49.6, 30.4, 7.2], far: [70.8, 30.6, 6.2], temple: [29, 30], knot: [55, 54] },
  tired: { width: 89.6, flip: true, top: [32, 10.5], brim: [32, 18], tilt: -9, scale: 1.05, near: [31.6, 35.8, 7], far: [52.6, 33, 6.2], temple: [11.8, 37], knot: [41, 56] },
  write: { width: 86.5, top: [45.5, 9.5], brim: [45.5, 17], tilt: 5, scale: 1.05, near: [41.4, 33.4, 7.6], far: [63, 36, 6.2], temple: [21, 31], knot: [46, 54] },
};

const INK = '#4A2F1D';
const line = { stroke: INK, strokeWidth: 1.4, strokeLinejoin: 'round', strokeLinecap: 'round' } as const;
const petals = (n: number, r: number, draw: (i: number) => ReactNode) => Array.from({ length: n }, (_, i) => <G key={i} transform={`rotate(${(360 / n) * i}) translate(0 ${-r})`}>{draw(i)}</G>);

const HEAD: Record<string, { name: string; on: 'top' | 'brim'; art: ReactNode }> = {
  salakot: { name: 'Salakot', on: 'brim', art: <>
    <Path d="M-31 1 Q-18 -11 -2.5 -21 Q0 -23 2.5 -21 Q18 -11 31 1 Q0 11 -31 1Z" fill="#D9A55B" {...line} />
    <Path d="M2.5 -21 Q18 -11 31 1 Q22 4.4 12 5.4 Q9 -9 0 -22Z" fill="#B97F3C" opacity={0.6} />
    <G fill="none" stroke="#8A5A28" strokeWidth={0.7} opacity={0.85}><Path d="M-7 -17.5 Q0 -14 7 -17.5 M-14 -12.5 Q0 -6.5 14 -12.5 M-21.5 -6.8 Q0 1.4 21.5 -6.8" /><Path d="M-1 -21 Q-13 -9 -18 3.4 M0 -21 Q-3 -8 -6 5.4 M1 -21 Q6 -8 7 5.4 M1.5 -21 Q15 -9 19 3.4" /></G>
    <Path d="M-31 1 Q0 11 31 1 Q0 7 -31 1Z" fill="#7A4A1E" {...line} strokeWidth={1} />
    <Path d="M-2.6 -21 Q-2 -25 0 -26 Q2 -25 2.6 -21 Q0 -19.6 -2.6 -21Z" fill="#F2C14A" {...line} strokeWidth={1.1} />
  </> },
  crown: { name: 'Crown', on: 'top', art: <>
    <Path d="M-13 3 L-16 -11 L-7.5 -4.5 L0 -15 L7.5 -4.5 L16 -11 L13 3 Q0 7 -13 3Z" fill="#FFC93A" {...line} />
    <Path d="M4 5 Q9 4.6 13 3 L16 -11 L9.5 -6 Q9 0 4 5Z" fill="#E39A17" opacity={0.7} />
    <Path d="M-13 1 Q0 5 13 1" fill="none" stroke="#B8750E" strokeWidth={0.9} />
    <Path d="M-11.6 -5.4 L-10.6 -0.6" stroke="#FFF1B8" strokeWidth={1.6} strokeLinecap="round" />
    <Circle cx={-16} cy={-11.6} r={2} fill="#E5564B" {...line} strokeWidth={1} /><Circle cy={-15.8} r={2.3} fill="#3E9C8F" {...line} strokeWidth={1} /><Circle cx={16} cy={-11.6} r={2} fill="#E5564B" {...line} strokeWidth={1} />
    <Ellipse cy={-1.4} rx={2.1} ry={2.6} fill="#E5564B" {...line} strokeWidth={0.9} />
  </> },
  party: { name: 'Party hat', on: 'top', art: <>
    <Path d="M-11.5 3 L0 -21 L11.5 3 Q0 7.4 -11.5 3Z" fill="#4FA7B8" {...line} />
    <Path d="M-8.6 -3 Q0 0.4 8.4 -3.4 L5.7 -9 Q0 -6 -5.7 -9Z" fill="#FFCB3D" /><Path d="M-3.5 -13.7 Q0 -12 3.5 -13.7 L0 -21Z" fill="#FFCB3D" />
    <Path d="M0 -21 L11.5 3 Q8 4.7 4 5.1 Q4.4 -9 0 -21Z" fill={INK} opacity={0.14} />
    <Path d="M-11.5 3 L0 -21 L11.5 3 Q0 7.4 -11.5 3Z" fill="none" {...line} />
    <G transform="translate(0 -21.5)">{petals(8, 2, () => <Ellipse rx={1.5} ry={2.7} fill="#F06A5D" stroke={INK} strokeWidth={0.7} />)}<Circle r={2} fill="#FF9184" /></G>
  </> },
  cap: { name: 'Graduation cap', on: 'top', art: <>
    <Path d="M-11.5 -6 V3 Q0 8 11.5 3 V-6Z" fill="#2B3350" {...line} />
    <Path d="M-23 -8 L0 -16.5 L23 -8 L0 0.4Z" fill="#3D4870" {...line} /><Path d="M-18 -8 L0 -14.6" stroke="#6D7AA8" strokeWidth={1} strokeLinecap="round" />
    <Path d="M0 -8.4 Q11 -8 17.5 -4 V5" fill="none" stroke="#FFCB3D" strokeWidth={1.5} strokeLinecap="round" /><Circle cy={-8.4} r={1.5} fill="#FFCB3D" />
    <Path d="M15.8 4.4 H19.2 L20.2 11 Q17.5 12.4 14.8 11Z" fill="#FFCB3D" {...line} strokeWidth={1} />
  </> },
  gumamela: { name: 'Gumamela', on: 'top', art: <G transform="translate(-15 1.5) scale(1.08)">
    <Path d="M4 3 Q14 -1 17 5 Q11 9.5 4 5Z M-4 4 Q-12 6 -11 13 Q-4 12 -2 6Z" fill="#5B9A55" {...line} strokeWidth={1.1} />
    {petals(5, 5.6, () => <><Path d="M0 5 Q-6.4 1 -4.6 -3.4 Q-2.6 -6 0 -4.4 Q2.6 -6 4.6 -3.4 Q6.4 1 0 5Z" fill="#EE5D62" {...line} strokeWidth={1.1} /><Path d="M0 4 V-1" stroke="#B4303F" strokeWidth={0.8} /></>)}
    <Circle r={2.3} fill="#A92A3A" /><Path d="M0 0 L5.6 -7" stroke="#FFD75E" strokeWidth={1.6} strokeLinecap="round" /><Circle cx={5.8} cy={-7.2} r={1.5} fill="#FFE58A" stroke={INK} strokeWidth={0.5} />
  </G> },
};

type Lens = [number, number, number];
const star = (r: number) => Array.from({ length: 10 }, (_, i) => { const a = (Math.PI / 5) * i - Math.PI / 2; const d = i % 2 ? r * 0.62 : r * 1.35; return `${i ? 'L' : 'M'}${(Math.cos(a) * d).toFixed(2)} ${(Math.sin(a) * d).toFixed(2)}`; }).join(' ') + 'Z';
const EYES: Record<string, { name: string; frame: string; lens: (r: number) => ReactNode }> = {
  round: { name: 'Round glasses', frame: '#7A3F22', lens: (r) => <><Circle r={r} fill="#FFFFFF" fillOpacity={0.16} stroke={INK} strokeWidth={2.5} /><Circle r={r} fill="none" stroke="#B0622F" strokeWidth={1.2} /><Path d={`M${-r * 0.62} ${-r * 0.2} Q${-r * 0.5} ${-r * 0.62} ${-r * 0.1} ${-r * 0.7}`} fill="none" stroke="#FFFFFF" strokeOpacity={0.8} strokeWidth={1.1} strokeLinecap="round" /></> },
  shades: { name: 'Sunglasses', frame: INK, lens: (r) => <><Path d={`M${-r * 1.12} ${-r * 0.72} Q0 ${-r * 1.02} ${r * 1.12} ${-r * 0.72} Q${r * 1.2} ${r * 0.98} 0 ${r * 0.98} Q${-r * 1.2} ${r * 0.98} ${-r * 1.12} ${-r * 0.72}Z`} fill="#2A2F3E" {...line} strokeWidth={1.8} /><Path d={`M${-r * 0.7} ${r * 0.1} L${-r * 0.1} ${-r * 0.62} M${-r * 0.32} ${r * 0.32} L${r * 0.36} ${-r * 0.5}`} stroke="#8EA0C6" strokeWidth={1.5} strokeLinecap="round" /></> },
  stars: { name: 'Star glasses', frame: INK, lens: (r) => <><Path d={star(r)} fill="#F47A9B" fillOpacity={0.62} stroke={INK} strokeWidth={3} strokeLinejoin="round" /><Path d={star(r)} fill="none" stroke="#FFCB3D" strokeWidth={1.5} strokeLinejoin="round" /></> },
};
function Glasses({ id, near, far, temple }: { id: string; near: Lens; far: Lens; temple: [number, number] }) {
  const g = EYES[id];
  const [x1, y1, r1] = near, [x2, y2, r2] = far;
  return (
    <>
      <Path d={`M${x1 - r1} ${y1 - 1} L${temple[0]} ${temple[1]} M${x1 + r1 * 0.94} ${y1 - r1 * 0.35} Q${(x1 + r1 + x2 - r2) / 2} ${Math.min(y1, y2) - 3} ${x2 - r2 * 0.94} ${y2}`} fill="none" stroke={g.frame} strokeWidth={1.9} strokeLinecap="round" />
      <G transform={`translate(${x1} ${y1}) rotate(-8)`}>{g.lens(r1)}</G>{r2 > 0 && <G transform={`translate(${x2} ${y2}) rotate(-8)`}>{g.lens(r2)}</G>}
    </>
  );
}

const NECK: Record<string, { name: string; art: ReactNode }> = {
  bandana: { name: 'Bandana', art: <>
    <Path d="M-22 -3.4 Q-10 -1.6 0 -3 Q8 -5 13 -8.6 Q14.6 -5.4 12.4 -3 Q7 1.4 0 2.6 Q-12 3 -22 -3.4Z" fill="#3E8F63" {...line} />
    <Path d="M-1 1 Q-8 4 -7.4 14 Q0 10.4 1.6 1.6Z M1 1 Q3.6 9 11 11.4 Q11.4 3.4 4.4 -0.6Z" fill="#4DA072" {...line} />
    <Path d="M-15 -0.8 Q-9 0.6 -4.6 0.2 M5 -1.4 Q8.6 -2.8 10.6 -5 M-3.4 4.6 Q-5 7.4 -5 10.2 M4.2 3 Q5.6 6 8.2 8" fill="none" stroke="#1F5A3C" strokeWidth={0.9} strokeLinecap="round" />
    <Ellipse cy={0} rx={4} ry={4.4} fill="#4DA072" {...line} /><Path d="M-1 -2.4 Q-2 0 -1 2.6" fill="none" stroke="#1F5A3C" strokeWidth={0.9} strokeLinecap="round" />
  </> },
  bow: { name: 'Bow tie', art: <G transform="scale(1.1)">
    <Path d="M0 0 Q-7 -9 -14 -7.4 Q-16 0 -13.4 7.4 Q-6 7.6 0 0Z" fill="#D9484E" {...line} /><Path d="M0 0 Q7 -9 14 -7.4 Q16 0 13.4 7.4 Q6 7.6 0 0Z" fill="#D9484E" {...line} />
    <Path d="M-4 0 Q-9 -2.6 -12 -2 M-4 1.6 Q-8 3 -11 4 M4 0 Q9 -2.6 12 -2 M4 1.6 Q8 3 11 4" fill="none" stroke="#8F2431" strokeWidth={0.9} strokeLinecap="round" /><Rect x={-3.4} y={-3.8} width={6.8} height={7.6} rx={2.6} fill="#EF6B68" {...line} />
  </G> },
  coin: { name: 'Lucky peso', art: <>
    <Path d="M-15 -4 Q-9 5 -1.6 9 M12 -7 Q9 4 1.6 9" fill="none" stroke={INK} strokeWidth={3} strokeLinecap="round" /><Path d="M-15 -4 Q-9 5 -1.6 9 M12 -7 Q9 4 1.6 9" fill="none" stroke="#FFCB3D" strokeWidth={1.4} strokeLinecap="round" />
    <Circle cy={15} r={8.2} fill="#F7B92B" {...line} /><Circle cy={15} r={5.9} fill="#FFD65A" stroke="#C07F12" strokeWidth={0.8} />
    <Path d="M-1.7 19 V11.4 H0.6 Q3 11.6 3 13.6 Q3 15.8 0.6 15.9 H-1.7 M-3.4 12.8 H4.2 M-3.4 14.5 H4.2" fill="none" stroke="#8A5608" strokeWidth={1.1} strokeLinecap="round" strokeLinejoin="round" /><Path d="M-6.4 11.4 Q-4.6 8.6 -1.8 8.1" fill="none" stroke="#FFF3C4" strokeWidth={1.2} strokeLinecap="round" />
  </> },
  sampaguita: { name: 'Sampaguita', art: <>
    {Array.from({ length: 15 }, (_, i) => { const a = Math.PI * (1 - i / 14); return [Math.cos(a) * 16 - 2, Math.sin(a) * 15 - 3] as const; }).map(([x, y], i) => <G key={i} transform={`translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${i * 27})`}>{petals(5, 1.7, () => <Ellipse rx={1.35} ry={2.1} fill="#FFFDF4" stroke="#8C7A55" strokeWidth={0.45} />)}<Circle r={0.9} fill="#FFE08A" /></G>)}
    <G transform="translate(-2 14)"><Path d="M0 0 Q-2 3 -1.4 7 M0 0 Q2 3 1.6 7" stroke="#5B9A55" strokeWidth={1.4} fill="none" strokeLinecap="round" />{petals(6, 2, () => <Ellipse rx={1.7} ry={2.6} fill="#FFFDF4" stroke="#8C7A55" strokeWidth={0.5} />)}<Circle r={1.4} fill="#FFCB3D" /><Circle cx={-1.4} cy={8} r={1.6} fill="#FFFDF4" stroke="#8C7A55" strokeWidth={0.5} /><Circle cx={1.6} cy={8} r={1.6} fill="#FFFDF4" stroke="#8C7A55" strokeWidth={0.5} /></G>
  </> },
};
export const WARDROBE: Record<Slot, { title: string; items: Record<string, { name: string }> }> = { head: { title: 'On the head', items: HEAD }, eyes: { title: 'Glasses', items: EYES }, neck: { title: 'Around the neck', items: NECK } };

/** Room above the art for hats, in hundredths of its height. */
const ROOM = 24;
/** Draws what the mascot wears, exactly over its image. */
export function Accessories({ pose, wear, height, width }: { pose: Pose; wear: Wear; height: number; width: number }) {
  const f = FITS[pose];
  const head = HEAD[wear.head ?? ''], neck = SLOTS.includes('neck') ? NECK[wear.neck ?? ''] : undefined;
  if (!head && !neck && !EYES[wear.eyes ?? '']) return null;
  const at = head?.on === 'brim' ? f.brim : f.top;
  return (
    <Svg aria-hidden style={{ position: 'absolute', left: 0, top: (-ROOM / 100) * height, width, height: height * (1 + ROOM / 100) }} width={width} height={height * (1 + ROOM / 100)} viewBox={`0 ${-ROOM} ${f.width} ${100 + ROOM}`}>
      <G transform={f.flip ? `translate(${f.width} 0) scale(-1 1)` : undefined}>
        {neck && <G transform={`translate(${f.knot[0]} ${f.knot[1]}) scale(${f.scale}) rotate(-5)`}>{f.flip && wear.neck === 'coin' ? <G transform="scale(-1 1)">{neck.art}</G> : neck.art}</G>}
        {EYES[wear.eyes ?? ''] && <Glasses id={wear.eyes!} near={f.near} far={f.far} temple={f.temple} />}
        {head && <G transform={`translate(${at[0]} ${at[1]}) rotate(${f.tilt}) scale(${f.scale})`}>{head.art}</G>}
      </G>
    </Svg>
  );
}
/** One item by itself, for the picker. */
export function AccessoryIcon({ slot, id, size }: { slot: Slot; id: string; size: number }) {
  const box = slot === 'eyes' ? '-20 -20 40 40' : slot === 'neck' ? '-20 -12 40 40' : HEAD[id].on === 'brim' ? '-34 -42 68 68' : id === 'gumamela' ? '-32 -14 38 36' : '-25 -30 50 50';
  return <Svg aria-hidden width={size} height={size} viewBox={box}>{slot === 'eyes' ? <Glasses id={id} near={[-9, 0, 7]} far={[9, 0, 7]} temple={[-19, -2]} /> : slot === 'neck' ? NECK[id].art : HEAD[id].art}</Svg>;
}
