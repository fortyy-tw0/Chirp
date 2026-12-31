import { type ReactNode, useId } from 'react';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { Drift } from './motion';
import { type Theme, useTheme } from './theme';

/** Original artwork: the place the mascot stands in. Each has a day and an evening version. */
type Look = { sky: string[]; sun: string; sunAt?: [number, number, number]; cloud?: string; land: ReactNode };
const Clouds = ({ c }: { c: string }) => <G fill={c} opacity={0.75}><Ellipse cx={300} cy={72} rx={34} ry={7} /><Ellipse cx={322} cy={65} rx={20} ry={7} /><Ellipse cx={60} cy={88} rx={26} ry={5} /></G>;
const hill = { far: 'M-200 150 Q-60 90 40 128 T200 122 T330 96 T600 130 V230 H-200Z', mid: 'M-200 178 Q-40 128 90 158 T270 142 T400 118 T600 150 V230 H-200Z', near: 'M-200 214 Q-30 176 120 198 T390 190 T600 204 V230 H-200Z' };
const TOWERS = [[-190, 60, 34], [-140, 88, 28], [-100, 70, 36], [-50, 104, 30], [-10, 76, 34], [30, 96, 26], [66, 66, 34], [108, 112, 26], [142, 84, 36], [186, 126, 28], [222, 92, 34], [262, 140, 26], [296, 104, 34], [338, 122, 28], [374, 84, 36], [418, 110, 30], [456, 72, 34], [500, 96, 40], [548, 66, 40]];

const PLACES: Record<string, { name: string; look: (dark: boolean, t: Theme) => Look }> = {
  fields: { name: 'Rice fields', look: (d) => { const c = d ? ['#3B3B3B', '#2C2C2C', '#1D1D1D', '#7A6A45'] : ['#A9CFAE', '#86BD7C', '#5FA262', '#D9E48F']; return {
    sky: d ? ['#1B1B1B', '#453A2A', '#B07C38'] : ['#CDEBF5', '#E7F3E4', '#FFE9AE'], sun: d ? '#FFD36B' : '#FFCB45', cloud: d ? '#6E6353' : '#FFFFFF', land: <>
      <Path d={hill.far} fill={c[0]} /><Path d={hill.mid} fill={c[1]} />
      <G fill="none" stroke={c[3]} strokeWidth={2} opacity={0.65}><Path d="M230 160 Q300 150 345 134 T480 134" /><Path d="M210 175 Q300 166 355 148 T480 148" /><Path d="M190 190 Q300 182 365 163 T480 164" /></G>
      <Path d={hill.near} fill={c[2]} />
      <G fill="none" stroke={c[3]} strokeWidth={2} strokeLinecap="round" opacity={0.7}><Path d="M372 206 q-2 -12 -8 -17 M374 206 q0 -14 2 -21 M376 206 q3 -10 9 -15" /><Path d="M150 212 q-2 -9 -6 -13 M152 212 q0 -10 2 -16 M154 212 q2 -8 7 -11" /></G>
    </> }; } },
  beach: { name: 'Beach', look: (d) => ({
    sky: d ? ['#152634', '#2F5468', '#D08D5A'] : ['#BFE7F7', '#E2F5F4', '#FFF1CC'], sun: d ? '#FFB45E' : '#FFD75E', sunAt: [214, 104, 19], cloud: d ? '#5E7480' : '#FFFFFF', land: <>
      <Path d="M-200 136 Q40 128 118 130 Q150 104 196 124 Q214 112 246 131 H600 V230 H-200Z" fill={d ? '#2C4A4C' : '#8CC3A2'} />
      <Rect x={-200} y={131} width={800} height={99} fill={d ? '#21566B' : '#58BCD0'} />
      <G stroke={d ? '#5B96A6' : '#C6EEF1'} strokeWidth={2} strokeLinecap="round" opacity={0.75}><Path d="M150 142 H196 M214 149 H282 M120 156 H168 M300 141 H352 M330 157 H392 M-60 146 H20 M420 148 H500" /></G>
      <Path d="M-200 186 Q-40 158 110 180 T330 170 T600 184 V230 H-200Z" fill={d ? '#B8D3CE' : '#F3FBF6'} opacity={0.8} /><Path d="M-200 192 Q-40 164 110 186 T330 176 T600 190 V230 H-200Z" fill={d ? '#9C7F50' : '#F4DDA2'} />
      <G stroke={d ? '#7C623B' : '#DDBE79'} strokeWidth={2} strokeLinecap="round"><Path d="M176 200 h12 M242 192 h9 M296 206 h13 M124 206 h8" /></G>
      <Path d="M352 200 Q360 150 344 100" fill="none" stroke={d ? '#5B4128' : '#A8753F'} strokeWidth={7} strokeLinecap="round" />
      <G fill={d ? '#2F6A47' : '#4E9E5C'}>{[-168, -128, -78, -30, 12].map((a) => <Path key={a} transform={`translate(344 100) rotate(${a})`} d="M0 0 Q22 -13 47 4 Q24 -3 0 4Z" />)}</G><Circle cx={341} cy={104} r={4} fill="#8A5A2E" /><Circle cx={349} cy={105} r={4} fill="#8A5A2E" />
    </> }) },
  volcano: { name: 'Volcano', look: (d) => ({
    sky: d ? ['#1D2436', '#4A4A66', '#D9875C'] : ['#CFE6F6', '#EAF1F0', '#FFE6BE'], sun: d ? '#FFC07A' : '#FFD15C', sunAt: [96, 92, 17], cloud: d ? '#6A6880' : '#FFFFFF', land: <>
      <Path d="M20 196 Q150 160 212 70 Q220 64 229 70 Q292 160 430 196Z" fill={d ? '#454B66' : '#8EA6BC'} /><Path d="M229 70 Q292 160 430 196 H262 Q258 120 222 67Z" fill={d ? '#363B54' : '#748DA6'} />
      <Path d="M212 70 Q220 64 229 70 Q238 88 246 99 L236 94 L230 106 L221 93 L212 107 L206 92 L197 97 Q206 84 212 70Z" fill={d ? '#B9BCD0' : '#F6FAFC'} />
      <Path d="M221 62 Q214 52 224 46 Q234 38 226 28" fill="none" stroke={d ? '#8E8CA6' : '#FFFFFF'} strokeWidth={7} strokeLinecap="round" opacity={0.75} />
      <G fill={d ? '#77748E' : '#FFFFFF'} opacity={0.8}><Ellipse cx={176} cy={137} rx={32} ry={5} /><Ellipse cx={290} cy={148} rx={38} ry={5} /></G>
      <Path d={hill.mid} fill={d ? '#2F5140' : '#7DB57A'} transform="translate(0 16)" /><Path d={hill.near} fill={d ? '#24422F' : '#56985B'} />
      <G fill={d ? '#1C3626' : '#468550'}>{[186, 206, 262, 318, 344, 372].map((x, i) => <Path key={x} d={`M${x} ${200 - (i % 2) * 4} q-9 -2 -7 -10 q1 -9 8 -10 q8 1 8 10 q1 8 -9 10Z`} />)}</G>
    </> }) },
  city: { name: 'City', look: (d) => ({
    sky: d ? ['#141B33', '#3A3560', '#C2736A'] : ['#CFE4F7', '#EDEBF2', '#FFE3C4'], sun: d ? '#FFE9B0' : '#FFCF6B', sunAt: [168, 84, 17], cloud: d ? '#54507A' : '#FFFFFF', land: <>
      <G fill={d ? '#3A3B62' : '#BFCBE0'}>{TOWERS.map(([x, h, w], i) => <Rect key={x} x={x + 14} y={196 - h * 0.92 - (i % 3) * 9} width={w - 4} height={h + 40} rx={3} />)}</G>
      {TOWERS.map(([x, h, w], i) => <G key={x}><Rect x={x} y={214 - h * 0.78} width={w} height={h} rx={3} fill={d ? ['#2A2C4E', '#313460', '#252847'][i % 3] : ['#93A7C9', '#A7B7D4', '#849ABF'][i % 3]} /><Path d={Array.from({ length: 5 }, (_, r) => `M${x + 6} ${224 - h * 0.78 + r * 11} H${x + w - 5}`).join(' ')} stroke={d ? '#FFD27A' : '#F5F8FC'} strokeOpacity={d ? 0.75 : 0.7} strokeWidth={3.4} strokeDasharray="4 5" /></G>)}
      <Path d={hill.near} fill={d ? '#263F35' : '#6FAE78'} /><G fill={d ? '#1D3229' : '#569462'}>{[170, 204, 250, 330, 366].map((x) => <Circle key={x} cx={x} cy={196} r={9} />)}</G>
    </> }) },
  sunset: { name: 'Sunset', look: (d) => ({
    sky: d ? ['#2A1D33', '#7A3D4F', '#E58A4E'] : ['#FBD9CF', '#FBC0A0', '#FFA873'], sun: d ? '#FFCF72' : '#FFE08A', sunAt: [214, 132, 34], land: <>
      <G fill={d ? '#5A3247' : '#F08F78'} opacity={0.75}><Rect x={250} y={74} width={96} height={6} rx={3} /><Rect x={292} y={88} width={70} height={5} rx={2.5} /><Rect x={96} y={96} width={72} height={5} rx={2.5} /></G>
      <Path d="M-200 158 Q-40 118 70 146 T236 140 T420 128 T600 150 V230 H-200Z" fill={d ? '#6B3A4C' : '#D9808A'} /><Path d="M-200 180 Q-20 146 120 170 T360 156 T600 176 V230 H-200Z" fill={d ? '#4D2C43' : '#B4637F'} /><Path d={hill.near} fill={d ? '#33203A' : '#7F4A72'} />
    </> }) },
  plain: { name: 'Plain', look: (d) => ({
    sky: d ? ['#2C2614', '#362D14', '#3F3415'] : ['#FFF3CF', '#FFE9A9', '#FFE08A'], sun: d ? '#4A3D18' : '#FFF1C2', sunAt: [80, 170, 0], land: <><Circle cx={74} cy={178} r={112} fill={d ? '#51431A' : '#FFD765'} opacity={0.55} /><Circle cx={74} cy={178} r={78} fill={d ? '#5F4E1C' : '#FFCB3D'} opacity={0.5} /></> }) },
};
export const SCENES = Object.entries(PLACES).map(([id, { name }]) => ({ id, name }));

/** With `live` the clouds drift, which needs them on a layer of their own between the sky and the land. */
export function Scene({ id, live }: { id?: string; live?: boolean }) {
  const t = useTheme();
  const key = 's' + useId().replace(/\W/g, '');
  const c = (PLACES[id ?? ''] ?? PLACES.fields).look(t.scheme === 'dark', t);
  const [x, y, r] = c.sunAt ?? [196, 118, 20];
  const layer = (what: ReactNode) => <Svg style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }} width="100%" height="100%" viewBox="0 0 390 230" preserveAspectRatio="xMidYMax slice" aria-hidden>{what}</Svg>;
  const sky = (
    <>
      <Defs>
        <LinearGradient id={key + 'a'} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={c.sky[0]} /><Stop offset="0.45" stopColor={c.sky[1]} /><Stop offset="0.8" stopColor={c.sky[2]} /></LinearGradient>
        <RadialGradient id={key + 'b'}><Stop offset="0" stopColor={c.sun} stopOpacity={0.75} /><Stop offset="1" stopColor={c.sun} stopOpacity={0} /></RadialGradient>
      </Defs>
      <Rect x={-200} width={790} height={230} fill={`url(#${key}a)`} />
      {r > 0 && <><Circle cx={x} cy={y} r={r * 4} fill={`url(#${key}b)`} /><Circle cx={x} cy={y} r={r} fill={c.sun} /></>}
    </>
  );
  const clouds = c.cloud && <Clouds c={c.cloud} />;
  if (!live) return layer(<>{sky}{clouds}{c.land}</>);
  return <>{layer(sky)}{clouds && <Drift>{layer(clouds)}</Drift>}{layer(c.land)}</>;
}
