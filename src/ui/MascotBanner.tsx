import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useApp } from '../state/app';
import { Bird, type Pose, useWear } from './Bird';
import { Tap } from './kit';
import { Scene } from './Scene';
import { radius, useTheme } from './theme';

/** An edge to edge scene with the mascot standing in it and a speech bubble beside it. Tap the mascot to dress it. */
export function MascotBanner({ pose, top, children, onPress, label, still }: { pose: Pose; top?: ReactNode; children: ReactNode; onPress?: () => void; label?: string; still?: boolean }) {
  const t = useTheme();
  const { prefs } = useApp();
  const hat = !!useWear().head;
  const small = useWindowDimensions().width < 350;
  const height = small ? 117 : 146;
  const room = small ? 30 : 40;
  const bubble = { backgroundColor: t.surface, borderRadius: radius.lg, padding: small ? 12 : 16, gap: 4 } as const;
  const bird = <Bird size={small ? 156 : 194} pose={pose} />;
  const frame = { height: height + room, marginTop: -room, paddingTop: room, marginLeft: -8, overflow: 'hidden' } as const;
  return (
    <View style={{ marginHorizontal: -16, overflow: 'hidden' }}>
      <Scene id={prefs.scene} />
      <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" aria-hidden>
        <Defs><LinearGradient id="fade" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={t.bg} /><Stop offset="0.12" stopColor={t.bg} stopOpacity={0.88} /><Stop offset="0.5" stopColor={t.bg} stopOpacity={0} /></LinearGradient></Defs>
        <Rect width="100%" height="100%" fill="url(#fade)" />
      </Svg>
      <View style={{ paddingHorizontal: 16, paddingTop: top ? 14 : 26, gap: hat ? 34 : 10 }}>
        {top}
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', minHeight: height, marginTop: hat && !top ? 16 : 0 }}>
          {still ? <View style={frame}>{bird}</View> : <Tap label="Dress up the mascot" onPress={() => router.push('/mascot')} style={frame}>{bird}</Tap>}
          <View style={{ width: 0, height: 0, marginBottom: 46, borderTopWidth: 9, borderBottomWidth: 9, borderRightWidth: 11, borderTopColor: 'transparent', borderBottomColor: 'transparent', borderRightColor: t.surface }} />
          <View style={{ flex: 1, marginLeft: -1, marginBottom: 14 }}>{onPress ? <Tap onPress={onPress} label={label} style={bubble}>{children}</Tap> : <View style={bubble}>{children}</View>}</View>
        </View>
      </View>
    </View>
  );
}
