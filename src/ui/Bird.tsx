import Svg, { Circle, Ellipse, Path } from 'react-native-svg';

/** Chirp's own mark, drawn for this project. */
export function Bird({ size = 72, mood = 'happy' }: { size?: number; mood?: 'happy' | 'alert' }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" accessible={false}>
      <Path d="M20 62C8 60 5 50 7 43c6 5 12 6 18 5z" fill="#D9962A" />
      <Path d="M42 86v9M56 86v9" stroke="#C4652A" strokeWidth={4} strokeLinecap="round" />
      <Path d="M51 16C73 16 86 32 86 53S72 90 49 90 16 76 16 57 29 16 51 16Z" fill="#F5B83D" />
      <Ellipse cx={56} cy={70} rx={20} ry={17} fill="#FFE3A3" />
      <Path d="M25 54c10-4 22 1 25 12-9 6-23 4-25-12Z" fill="#D9962A" />
      <Path d="M46 18c-3-6-1-11 4-13 0 4 2 6 6 7-1 4-4 6-10 6Z" fill="#D9962A" />
      <Path d="M80 44l16 6-15 8c-4-4-4-10-1-14Z" fill="#E4702E" />
      <Circle cx={65} cy={42} r={mood === 'alert' ? 8 : 6.5} fill="#1B2A2E" />
      <Circle cx={67.5} cy={39.5} r={2.3} fill="#FFFFFF" />
      {mood === 'alert' && <Path d="M55 28l13-3" stroke="#1B2A2E" strokeWidth={3} strokeLinecap="round" />}
    </Svg>
  );
}
