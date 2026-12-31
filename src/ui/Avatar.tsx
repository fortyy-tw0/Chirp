import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { useTheme } from './theme';

const INK = '#4A2F1D';
/** The mascot for small sizes: hat, glasses and beak in flat shapes, with no feathers or fine lines. Use `Bird` from about 72 px up. */
export function Avatar({ size = 44 }: { size?: number }) {
  const t = useTheme();
  return (
    <Svg aria-hidden testID="avatar" width={size} height={size} viewBox="0 0 44 44">
      <Rect width={44} height={44} rx={12} fill={t.primarySoft} />
      <Circle cx={22} cy={27} r={14} fill="#FFCB3D" />
      <Path d="M17 34 Q22 30.4 27 34 Q22 40.4 17 34Z" fill="#F0812F" />
      <Path d="M20.4 26.4 Q22 25.2 23.6 26.4" fill="none" stroke={INK} strokeWidth={1.8} />
      {[15.6, 28.4].map((x) => <Circle key={x} cx={x} cy={27} r={4.8} fill="#FFF8E3" stroke={INK} strokeWidth={1.8} />)}
      {/* Closed, smiling eyes, as on the full mascot. */}
      {[15.6, 28.4].map((x) => <Path key={x} d={`M${x - 2.4} 28.2 Q${x} 24.8 ${x + 2.4} 28.2`} fill="none" stroke={INK} strokeWidth={1.8} strokeLinecap="round" />)}
      <Path d="M5 17.6 Q14.5 11.4 20.6 4.8 Q22 3.4 23.4 4.8 Q29.5 11.4 39 17.6 Q22 22 5 17.6Z" fill="#D9A55B" stroke={INK} strokeWidth={1.4} strokeLinejoin="round" />
      <Path d="M23.2 5.4 Q29.3 11.8 38 17.6 Q33 18.9 27.4 19.3 Q27 11 23.2 5.4Z" fill="#B97F3C" />
    </Svg>
  );
}
