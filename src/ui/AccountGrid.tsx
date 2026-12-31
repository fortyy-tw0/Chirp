import * as Haptics from 'expo-haptics';
import { useEffect, useRef, useState } from 'react';
import { Animated, type GestureResponderEvent, Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import type { Account } from '../db/types';
import { cardLook } from './BrandMark';
import { IconButton } from './kit';
import { AccountCard } from './shared';
import { useAppear } from './motion';
import { radius, useTheme } from './theme';

const GAP = 12;
type Props = {
  accounts: Account[]; list: boolean; hidden?: boolean;
  onOpen: (a: Account) => void; onMenu: (a: Account) => void; onReorder: (ids: string[]) => void;
  /** The page must stop scrolling while a card is held. */
  onHold: (held: boolean) => void;
};

/** Every account in one grid, in the person's own order. Press and hold a card, then drag it. */
export function AccountGrid({ accounts, list, hidden, onOpen, onMenu, onReorder, onHold }: Props) {
  const t = useTheme();
  const { fontScale } = useWindowDimensions();
  const [width, setWidth] = useState(0);
  const [order, setOrder] = useState(accounts.map((a) => a.id));
  const [held, setHeld] = useState<string | null>(null);
  const drag = useRef<{ id: string; from: number; moving: boolean; x: number; y: number; order: string[] } | null>(null);
  const offset = useRef(new Animated.ValueXY()).current;
  const saved = accounts.map((a) => a.id).join();
  useEffect(() => { if (!drag.current) setOrder(saved ? saved.split(',') : []); }, [saved]);

  const cols = list ? 1 : width >= 860 ? 4 : width >= 560 ? 3 : 2;
  const w = (width - GAP * (cols - 1)) / cols;
  const h = Math.round((list ? 76 : 148) * Math.min(1.5, Math.max(1, fontScale)));
  const place = (i: number) => ({ x: (i % cols) * (w + GAP), y: Math.floor(i / cols) * (h + GAP) });
  const byId = new Map(accounts.map((a) => [a.id, a]));
  const ids = order.filter((id) => byId.has(id));

  const lift = (id: string) => {
    if (accounts.length < 2) return;
    drag.current = { id, from: ids.indexOf(id), moving: false, x: 0, y: 0, order: ids };
    offset.setValue({ x: 0, y: 0 });
    setHeld(id); onHold(true);
    if (Platform.OS !== 'web') void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  };
  const drop = () => {
    const d = drag.current;
    if (!d) return;
    drag.current = null;
    setHeld(null); onHold(false);
    if (d.order.join() !== saved) onReorder(d.order);
  };
  const move = (e: GestureResponderEvent) => {
    const d = drag.current;
    if (!d) return;
    const dx = e.nativeEvent.pageX - d.x, dy = e.nativeEvent.pageY - d.y;
    offset.setValue({ x: dx, y: dy });
    const at = place(d.from);
    const col = Math.max(0, Math.min(cols - 1, Math.round((at.x + dx) / (w + GAP))));
    const row = Math.max(0, Math.round((at.y + dy) / (h + GAP)));
    const to = Math.min(d.order.length - 1, row * cols + col);
    if (d.order[to] === d.id) return;
    d.order = d.order.filter((x) => x !== d.id);
    d.order.splice(to, 0, d.id);
    setOrder(d.order);
  };
  // Touch browsers scroll the page unless the move itself is cancelled.
  useEffect(() => {
    if (Platform.OS !== 'web' || !held) return;
    const stop = (e: TouchEvent) => e.preventDefault();
    document.addEventListener('touchmove', stop, { passive: false });
    return () => document.removeEventListener('touchmove', stop);
  }, [held]);

  const rows = Math.ceil(ids.length / cols);
  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ height: rows * h + Math.max(0, rows - 1) * GAP }}
      onMoveShouldSetResponderCapture={() => drag.current !== null}
      onResponderGrant={(e) => { if (drag.current) Object.assign(drag.current, { moving: true, x: e.nativeEvent.pageX, y: e.nativeEvent.pageY }); }}
      onResponderMove={move} onResponderRelease={drop} onResponderTerminate={drop} onResponderTerminationRequest={() => false}>
      {width > 0 && accounts.map((a) => {
        const i = ids.indexOf(a.id);
        if (i < 0) return null;
        const look = cardLook(t, a);
        const mine = held === a.id && drag.current;
        return (
          <Cell key={a.id} order={i} at={place(mine ? drag.current!.from : i)} held={!!mine} offset={offset} w={w} h={h}>
            <View pointerEvents="none" testID="account-fill" style={[StyleSheet.absoluteFill, { borderRadius: list ? radius.lg : radius.xl, backgroundColor: look.fill }]} />
            <AccountCard small={w < 150} a={a} list={list} hidden={hidden} onPress={() => onOpen(a)} onHold={() => lift(a.id)}
              onLetGo={() => setTimeout(() => { if (drag.current && !drag.current.moving) drop(); }, 0)} />
            <View style={{ position: 'absolute', right: 2, top: list ? (h - 44) / 2 : 4 }}><IconButton icon="ellipsis-horizontal" color={look.ink} label={`Options for ${a.name}`} onPress={() => onMenu(a)} /></View>
          </Cell>
        );
      })}
    </View>
  );
}

function Cell({ order, at, held, offset, w, h, children }: { order: number; at: { x: number; y: number }; held: boolean; offset: Animated.ValueXY; w: number; h: number; children: React.ReactNode }) {
  const pos = useRef(new Animated.ValueXY(at)).current;
  useEffect(() => {
    const a = Animated.spring(pos, { toValue: at, useNativeDriver: false, speed: 22, bounciness: 3 });
    a.start();
    return () => a.stop();
  }, [at.x, at.y, pos]);
  // Same driver as the position, because both move this one view.
  const show = useAppear({ delay: 160 + Math.min(order, 7) * 60, spring: true, native: false });
  const x = held ? Animated.add(pos.x, offset.x) : pos.x;
  const y = held ? Animated.add(pos.y, offset.y) : pos.y;
  return <Animated.View style={{ position: 'absolute', left: 0, top: 0, width: w, height: h, zIndex: held ? 2 : 0, elevation: held ? 8 : 0, transform: [{ translateX: x }, { translateY: y }, { scale: held ? 1.04 : show.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1] }) }] }}>{children}</Animated.View>;
}
