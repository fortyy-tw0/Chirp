import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { useTheme } from './theme';

export type PlanIconName = 'budgets' | 'goals' | 'debt' | 'owed' | 'planned';
/** Two-tone pictures for the Plan page, drawn on a 32 by 32 grid. */
export function PlanIcon({ name, size = 34 }: { name: PlanIconName; size?: number }) {
  const t = useTheme();
  const a = t.mark, b = t.markSoft;
  return (
    <Svg width={size} height={size} viewBox="0 0 32 32" aria-hidden>
      {name === 'budgets' && <><Path d="M14 5A12.5 12.5 0 1 0 26.5 18H16a2 2 0 0 1-2-2Z" fill={b} /><Path d="M18 3.6a1.6 1.6 0 0 1 1.9-1.5A12 12 0 0 1 29.4 12a1.6 1.6 0 0 1-1.6 1.9H19.6A1.6 1.6 0 0 1 18 12.300Z" fill={a} /></>}
      {name === 'goals' && <><Path d="M8 5l19 7.200a1.500 1.500 0 0 1 0 2.800L8 22Z" fill={b} /><Rect x={5} y={3} width={3.600} height={27} rx={1.800} fill={a} /></>}
      {name === 'debt' && <><Path d="M5 4.500 8.700 2.500 12.300 4.500 16 2.500 19.700 4.500 23.300 2.500 27 4.500V27.500L23.300 29.500 19.700 27.500 16 29.500 12.300 27.500 8.700 29.500 5 27.500Z" fill={t.warnSoft} stroke={t.warn} strokeOpacity={0.35} /><Path d="M10.500 11h8M10.500 16h11M10.500 21h11" stroke={t.warn} strokeWidth={2.400} strokeLinecap="round" /></>}
      {name === 'owed' && <><Rect x={1.500} y={5} width={29} height={18} rx={4} fill={b} /><Path d="M1.500 11V9a4 4 0 0 1 4-4h2a6 6 0 0 1-6 6ZM30.500 11V9a4 4 0 0 0-4-4h-2a6 6 0 0 0 6 6ZM1.500 17v2a4 4 0 0 0 4 4h2a6 6 0 0 0-6-6ZM30.500 17v2a4 4 0 0 1-4 4h-2a6 6 0 0 1 6-6Z" fill={a} /><Circle cx={16} cy={14} r={4} fill={a} /><Path d="M5 27.500h22" stroke={a} strokeWidth={2.400} strokeLinecap="round" /></>}
      {name === 'planned' && <><Path d="M3 13h26v11a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5Z" fill={b} /><Path d="M3 12V9.500a5 5 0 0 1 5-5h16a5 5 0 0 1 5 5V12Z" fill={a} /><Path d="M9.500 2.500v4M22.500 2.500v4" stroke={a} strokeWidth={3} strokeLinecap="round" /><Circle cx={24} cy={24} r={7.500} fill={t.surface} /><Circle cx={24} cy={24} r={6} fill={a} /><Path d="M24 21v3.200l2 1.300" stroke={t.surface} strokeWidth={1.700} strokeLinecap="round" fill="none" /></>}
    </Svg>
  );
}
