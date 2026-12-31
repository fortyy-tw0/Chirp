import { router, useIsFocused } from 'expo-router';
import { type ReactNode, useId } from 'react';
import { StyleSheet, useWindowDimensions, View, type ViewStyle } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useApp } from '../state/app';
import { Bird, type Pose, useWear } from './Bird';
import { Tap } from './kit';
import { Speak } from './motion';
import { Scene } from './Scene';
import { radius, useTheme } from './theme';

/** Eased, so neither end of a fade shows as a line. */
const EASE = [[0, 1], [0.15, 0.92], [0.35, 0.68], [0.55, 0.38], [0.75, 0.14], [1, 0]];
/** For the ground in front of the mascot on Accounts: solid at the foot, so no cut is left to see. */
const GROUND = [[0, 1], [0.12, 1], [0.3, 0.84], [0.5, 0.52], [0.7, 0.22], [0.86, 0.06], [1, 0]];
/** The Accounts banner. Change these to tune it. `left` places the mascot, `gap` is from the mascot to the bubble, `ground` is the height of the bottom fade and `sides` the width of the side fades on wide screens, all in px. `dusk` settles the mascot into the evening scene. */
const HERO = { size: 174, left: { card: 0, page: -8 }, gap: { card: 32, page: 26 }, ground: 92, sides: 56, dusk: 'saturate(0.95) brightness(0.94)' };
/** One edge of the scene melting into the color around it. */
function Fade({ from, color, style, ease = EASE }: { ease?: number[][]; from: 'top' | 'bottom' | 'left' | 'right'; color: string; style: ViewStyle }) {
  const id = 'f' + useId().replace(/\W/g, '');
  const [x1, y1, x2, y2] = { top: [0, 0, 0, 1], bottom: [0, 1, 0, 0], left: [0, 0, 1, 0], right: [1, 0, 0, 0] }[from];
  return (
    <View pointerEvents="none" testID={`fade-${from}`} style={[{ position: 'absolute' }, style]}>
      <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" aria-hidden>
        <Defs><LinearGradient id={id} x1={x1} y1={y1} x2={x2} y2={y2}>{ease.map(([at, o]) => <Stop key={at} offset={at} stopColor={color} stopOpacity={o} />)}</LinearGradient></Defs>
        <Rect width="100%" height="100%" fill={`url(#${id})`} />
      </Svg>
    </View>
  );
}

/** An edge to edge scene with the mascot standing in it and a speech bubble beside it. Tap the mascot to dress it. */
export function MascotBanner({ pose, top, children, onPress, label, still, card, hero }: { /** The Accounts banner, which carries the net worth. */ hero?: boolean; /** A rounded card on wide screens, in place of a scene from edge to edge. */ card?: boolean; pose: Pose; top?: ReactNode; children: ReactNode; onPress?: () => void; label?: string; still?: boolean }) {
  const t = useTheme();
  const { prefs } = useApp();
  const hat = !!useWear().head;
  /** Accounts and phones have no card at all: the scene fades into the page. */
  const boxed = card && !hero;
  const around = boxed ? t.surface : t.bg;
  const small = useWindowDimensions().width < 350;
  const height = small ? 117 : 146;
  const room = small ? 30 : 40;
  const pad = small ? 12 : 16;
  /** One step above the card, so the bubble keeps its edge where the scene has faded. */
  const raised = boxed ? t.sunken : t.surface;
  const bubble = { backgroundColor: raised, borderRadius: radius.lg, padding: pad, gap: 4 } as const;
  /** Half the height of a bubble with one line, so the pointer always meets the first line. */
  const middle = pad + 11;
  const bird = <Bird size={small ? 156 : hero ? HERO.size : 194} pose={pose} still={!useIsFocused()} />;
  const frame = { height: height + room, marginTop: -room, paddingTop: room, marginLeft: hero ? HERO.left[card ? 'card' : 'page'] : card ? 6 : -8, overflow: 'hidden', filter: hero && t.scheme === 'dark' ? HERO.dusk : undefined } as const;
  return (
    <View style={[{ overflow: 'hidden' }, card ? { backgroundColor: around, flex: 1, justifyContent: 'flex-end' } : { marginHorizontal: -16 }]}>
      <Scene id={prefs.scene} live />
      <Fade from="top" color={around} style={{ left: 0, right: 0, top: -1, height: !card ? '55%' : top ? '70%' : 36 }} />
      {card && <><Fade from="left" color={around} style={{ left: -1, top: 0, bottom: 0, width: hero ? HERO.sides : 30 }} /><Fade from="right" color={around} style={{ right: -1, top: 0, bottom: 0, width: hero ? HERO.sides : 30 }} /></>}
      <View style={{ paddingHorizontal: 16, paddingTop: top ? 14 : 26, gap: hat ? 34 : 10 }}>
        {top}
        <View style={{ flexDirection: 'row', minHeight: height, marginTop: hat && !top ? 16 : 0 }}>
          {still ? <View style={[frame, { alignSelf: 'flex-end' }]}>{bird}</View> : <Tap label="Dress up the mascot" onPress={() => router.push('/mascot')} style={[frame, { alignSelf: 'flex-end' }]}>{bird}</Tap>}
          {/* In front of the mascot, so its body fades out with the ground, and behind the bubble. */}
          <Fade from="bottom" color={around} ease={hero ? GROUND : EASE} style={{ left: -16, right: -16, bottom: -2, height: small ? 44 : hero ? HERO.ground : card ? 50 : 60 }} />
          <Speak words={label} style={{ flex: 1, marginLeft: small ? 10 : hero ? HERO.gap[card ? 'card' : 'page'] : card ? 22 : 16, marginTop: small ? 12 : 20, marginBottom: 12, alignSelf: 'flex-start', maxWidth: card ? 400 : undefined }}>
            <View testID="pointer" style={{ position: 'absolute', left: -10, top: middle - 9, width: 0, height: 0, borderTopWidth: 9, borderBottomWidth: 9, borderRightWidth: 11, borderTopColor: 'transparent', borderBottomColor: 'transparent', borderRightColor: raised }} />
            {onPress ? <Tap testID="bubble" onPress={onPress} label={label} style={bubble}>{children}</Tap> : <View style={bubble}>{children}</View>}
          </Speak>
        </View>
      </View>
      {/* Rounds the card from above. Clipping it instead lets the scene show through as a thin line along the curves. */}
      {boxed && <View pointerEvents="none" style={{ position: 'absolute', left: -radius.xl, right: -radius.xl, top: -radius.xl, bottom: -radius.xl, borderWidth: radius.xl, borderRadius: radius.xl * 2, borderColor: t.bg }} />}
    </View>
  );
}
