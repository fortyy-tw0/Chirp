import { Image } from 'react-native';

/** The official Chirp mascot (`logo`) and its other poses. Artwork supplied by the project owner. */
const POSES = {
  logo: { source: require('../../assets/mascot/official.png'), ratio: 440 / 459 },
  wave: { source: require('../../assets/mascot/wave.png'), ratio: 273 / 340 },
  think: { source: require('../../assets/mascot/think.png'), ratio: 213 / 333 },
  smile: { source: require('../../assets/mascot/smile.png'), ratio: 222 / 338 },
  cheer: { source: require('../../assets/mascot/cheer.png'), ratio: 285 / 330 },
};
export type Pose = keyof typeof POSES;

/** `size` is the height. Purely decorative: the message always stands beside it as text. */
export function Bird({ size = 72, pose = 'logo' }: { size?: number; pose?: Pose }) {
  const { source, ratio } = POSES[pose];
  return <Image source={source} accessible={false} aria-hidden style={{ height: size, width: Math.round(size * ratio) }} resizeMode="contain" />;
}
