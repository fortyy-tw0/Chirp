import { Image, View } from 'react-native';
import { useApp } from '../state/app';
import { Blink } from './motion';
import { Accessories, FITS, type Pose, type Wear } from './accessories';

/** The official Chirp mascot (`logo`) and its other poses. Artwork supplied by the project owner. */
export const ART: Record<Pose, number> = {
  logo: require('../../assets/mascot/official.png'),
  wave: require('../../assets/mascot/wave.png'),
  think: require('../../assets/mascot/think.png'),
  smile: require('../../assets/mascot/smile.png'),
  cheer: require('../../assets/mascot/cheer.png'),
  hello: require('../../assets/mascot/hello.png'),
  look: require('../../assets/mascot/look.png'),
  content: require('../../assets/mascot/content.png'),
  run: require('../../assets/mascot/run.png'),
  tired: require('../../assets/mascot/tired.png'),
  write: require('../../assets/mascot/write.png'),
};
/** The same poses with their eyes shut, drawn over the artwork when it blinks. `smile` and `content` already have closed eyes. */
export const SHUT: Partial<Record<Pose, number>> = {
  logo: require('../../assets/mascot/blink/official.png'),
  wave: require('../../assets/mascot/blink/wave.png'),
  think: require('../../assets/mascot/blink/think.png'),
  cheer: require('../../assets/mascot/blink/cheer.png'),
  hello: require('../../assets/mascot/blink/hello.png'),
  look: require('../../assets/mascot/blink/look.png'),
  run: require('../../assets/mascot/blink/run.png'),
  tired: require('../../assets/mascot/blink/tired.png'),
  write: require('../../assets/mascot/blink/write.png'),
};
export type { Pose };
export const useWear = (): Wear => { const { prefs } = useApp(); return { head: prefs.wearHead, eyes: prefs.wearEyes, neck: prefs.wearNeck }; };

/** `size` is the height, without any hat. Purely decorative: the message always stands beside it as text. */
export function Bird({ size = 72, pose = 'logo', still }: { size?: number; pose?: Pose; /** For a page that is not showing. */ still?: boolean }) {
  const wear = useWear();
  const width = Math.round((size * FITS[pose].width) / 100);
  return (
    <View aria-hidden style={{ width, height: size }}>
      <Image source={ART[pose]} accessible={false} style={{ height: size, width }} resizeMode="contain" />
      {SHUT[pose] && <Blink key={pose} on={!still}><Image source={SHUT[pose]} accessible={false} style={{ height: size, width }} resizeMode="contain" /></Blink>}
      <Accessories pose={pose} wear={wear} height={size} width={width} />
    </View>
  );
}
