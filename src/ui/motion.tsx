import { Children, Fragment, isValidElement, type ReactNode, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, type StyleProp, View, type ViewStyle } from 'react-native';

/** All movement in the app starts here, and all of it stops when the person has asked for less motion. */
let reduced = Platform.OS === 'web' && typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const listeners = new Set<() => void>();
const setReduced = (v: boolean) => { if (v !== reduced) { reduced = v; listeners.forEach((l) => l()); } };
AccessibilityInfo.isReduceMotionEnabled().then(setReduced, () => {});
AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
export const useReduced = () => useSyncExternalStore((l) => { listeners.add(l); return () => { listeners.delete(l); }; }, () => reduced, () => false);

/** Moves and fades run off the main thread on phones. */
export const NATIVE = Platform.OS !== 'web';
const OUT = Easing.out(Easing.cubic);
const between = (v: Animated.Value, from: number | string, to: number | string) => v.interpolate({ inputRange: [0, 1], outputRange: [from, to] as string[] });

/** Runs from 0 to 1 once, when the component appears. */
export function useAppear({ delay = 0, duration = 380, spring, native = NATIVE }: { delay?: number; duration?: number; spring?: boolean; native?: boolean }) {
  const still = useReduced();
  const v = useRef(new Animated.Value(still ? 1 : 0)).current;
  useEffect(() => {
    if (still) { v.setValue(1); return; }
    const a = spring ? Animated.spring(v, { toValue: 1, delay, speed: 9, bounciness: 9, useNativeDriver: native, isInteraction: false }) : Animated.timing(v, { toValue: 1, delay, duration, easing: OUT, useNativeDriver: native, isInteraction: false });
    a.start();
    return () => a.stop();
    // Plays once. Later changes to the timing must not replay it.
  }, [still, v]);
  return v;
}
/** Goes from 0 to 1 and back for as long as `on` is true, then settles at 0. */
function useSway(on: boolean, duration: number) {
  const still = useReduced();
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!on || still) { v.setValue(0); return; }
    const leg = (toValue: number) => Animated.timing(v, { toValue, duration, easing: Easing.inOut(Easing.sin), useNativeDriver: NATIVE, isInteraction: false });
    const a = Animated.loop(Animated.sequence([leg(1), leg(0)]));
    a.start();
    return () => a.stop();
  }, [on, still, duration, v]);
  return v;
}

/** Fades up into place. */
export function Enter({ children, delay, rise = 16, style, duration }: { children: ReactNode; delay?: number; rise?: number; duration?: number; style?: StyleProp<ViewStyle> }) {
  const v = useAppear({ delay, duration });
  return <Animated.View style={[style, { opacity: v, transform: [{ translateY: between(v, rise, 0) }] }]}>{children}</Animated.View>;
}
/** The parts of a page arrive one after another. `gap` is the page's own spacing. */
export function Stagger({ children, gap }: { children: ReactNode; gap: number }) {
  const parts = isValidElement<{ children?: ReactNode }>(children) && children.type === Fragment ? children.props.children : children;
  return <>{Children.toArray(parts).map((c, i) => <Enter key={isValidElement(c) ? c.key : i} delay={Math.min(i, 6) * 55} style={{ gap }}>{c}</Enter>)}</>;
}
/** A small spring, played when `on` becomes true. */
export function Pop({ on, children }: { on: unknown; children: ReactNode }) {
  const still = useReduced();
  const v = useRef(new Animated.Value(1)).current;
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (!on || still) return;
    v.setValue(0.72);
    const a = Animated.spring(v, { toValue: 1, speed: 14, bounciness: 14, useNativeDriver: NATIVE, isInteraction: false });
    a.start();
    return () => { a.stop(); v.setValue(1); };
  }, [on, still, v]);
  return <Animated.View style={{ transform: [{ scale: v }] }}>{children}</Animated.View>;
}
/** Bars rise from their base. */
export function Grow({ children, delay, style }: { children?: ReactNode; delay?: number; style?: StyleProp<ViewStyle> }) {
  const v = useAppear({ delay, duration: 620 });
  return <Animated.View style={[style, { transformOrigin: 'bottom', transform: [{ scaleY: between(v, 0.02, 1) }] }]}>{children}</Animated.View>;
}
/** A line draws from left to right. */
export function Reveal({ children }: { children: ReactNode }) {
  const v = useAppear({ duration: 900, native: false });
  return <Animated.View style={{ overflow: 'hidden', width: between(v, '0%', '100%') }}>{children}</Animated.View>;
}
export function SpinIn({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const v = useAppear({ duration: 700 });
  return <Animated.View style={[style, { opacity: v, transform: [{ rotate: between(v, '-110deg', '0deg') }, { scale: between(v, 0.8, 1) }] }]}>{children}</Animated.View>;
}
/** The marker behind the chosen item in a row of equal parts. It slides to the next one. */
export function Marker({ index, count, color, radius, height }: { index: number; count: number; color: string; radius: number; height?: number }) {
  const still = useReduced();
  const v = useRef(new Animated.Value(index)).current;
  useEffect(() => {
    if (still) { v.setValue(index); return; }
    const a = Animated.spring(v, { toValue: index, speed: 18, bounciness: 5, useNativeDriver: false, isInteraction: false });
    a.start();
    return () => a.stop();
  }, [index, still, v]);
  if (index < 0) return null;
  return <Animated.View pointerEvents="none" style={{ position: 'absolute', top: 0, bottom: height ? undefined : 0, height, width: `${100 / count}%`, borderRadius: radius, backgroundColor: color, left: v.interpolate({ inputRange: [0, 1], outputRange: ['0%', `${100 / count}%`] }) }} />;
}
/** A flame that flickers. */
export function Flicker({ on, children }: { on: boolean; children: ReactNode }) {
  const v = useSway(on, 620);
  return <Animated.View style={{ transformOrigin: 'bottom', transform: [{ scaleY: between(v, 1, 1.12) }, { rotate: between(v, '-3deg', '3deg') }] }}>{children}</Animated.View>;
}
/** Clouds that wander from side to side. */
export function Drift({ children }: { children: ReactNode }) {
  const v = useSway(true, 14000);
  return <Animated.View pointerEvents="none" style={{ position: 'absolute', top: 0, bottom: 0, left: -40, right: -40, transform: [{ translateX: between(v, -14, 16) }] }}>{children}</Animated.View>;
}
/** The speech bubble grows out of its pointer, and again whenever the words change. */
export function Speak({ words, children, style }: { words?: string; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const still = useReduced();
  const v = useRef(new Animated.Value(still ? 1 : 0)).current;
  const first = useRef(true);
  useEffect(() => {
    if (still) { v.setValue(1); return; }
    v.setValue(first.current ? 0 : 0.6);
    const a = Animated.spring(v, { toValue: 1, delay: first.current ? 320 : 0, speed: 14, bounciness: 9, useNativeDriver: NATIVE, isInteraction: false });
    first.current = false;
    a.start();
    return () => a.stop();
  }, [words, still, v]);
  return <Animated.View style={[style, { opacity: v.interpolate({ inputRange: [0, 0.6, 1], outputRange: [0, 1, 1], extrapolate: 'clamp' }), transformOrigin: 'left top', transform: [{ scale: between(v, 0.5, 1) }] }]}>{children}</Animated.View>;
}
/** How the mascot carries itself: it hops up when it arrives or changes pose, then breathes. Each pose has its own rhythm. */
const HABIT = { logo: [1500, 2, 0.016, 0], wave: [720, 3.2, 0.008, 0], think: [2300, 2.6, 0.01, 0], smile: [1700, 1.4, 0.018, 0], cheer: [430, 2.4, 0.022, 7], hello: [760, 2.4, 0.01, 0], look: [2100, 2.2, 0.008, 0], content: [1900, 1, 0.02, 0], run: [360, 2.2, 0.012, 5], tired: [2600, 1.4, 0.022, 0], write: [1300, 1.2, 0.01, 0] } as const;
export function Alive({ pose, on, children }: { pose: keyof typeof HABIT; on: boolean; children: ReactNode }) {
  const [pace, lean, breath, jump] = HABIT[pose];
  const still = useReduced();
  const idle = useSway(on, pace);
  const v = useRef(new Animated.Value(still ? 1 : 0)).current;
  const first = useRef(true);
  useEffect(() => {
    if (still) { v.setValue(1); return; }
    v.setValue(first.current ? 0 : 0.8);
    const a = Animated.spring(v, { toValue: 1, delay: first.current ? 120 : 0, speed: 10, bounciness: 14, useNativeDriver: NATIVE, isInteraction: false });
    first.current = false;
    a.start();
    return () => a.stop();
  }, [pose, still, v]);
  return (
    <Animated.View style={{ transformOrigin: 'bottom', transform: [{ translateY: between(v, 80, 0) }] }}>
      <Animated.View style={{ transformOrigin: 'bottom', transform: [{ translateY: between(idle, 0, -jump) }, { rotate: between(idle, `${-lean / 2}deg`, `${lean / 2}deg`) }, { scaleY: between(idle, 1, 1 + breath) }] }}>{children}</Animated.View>
    </Animated.View>
  );
}
/** Browsers have no page transitions of their own, so a page fades up. Phones use the system's. */
export function Page({ children, shown = true }: { children: ReactNode; shown?: boolean }) {
  const still = useReduced();
  const v = useRef(new Animated.Value(NATIVE || still ? 1 : 0)).current;
  useEffect(() => {
    if (NATIVE || !shown) return;
    if (still) { v.setValue(1); return; }
    v.setValue(0);
    const a = Animated.timing(v, { toValue: 1, duration: 260, easing: OUT, useNativeDriver: false, isInteraction: false });
    a.start();
    return () => a.stop();
  }, [shown, still, v]);
  if (NATIVE) return <View style={{ flex: 1 }}>{children}</View>;
  return <Animated.View style={{ flex: 1, opacity: v, transform: [{ translateY: between(v, 10, 0) }] }}>{children}</Animated.View>;
}
/** Counts from the last amount to the new one. Whole amounts stay whole on the way. */
export function useCount(value: number, on: boolean) {
  const still = useReduced();
  const [now, setNow] = useState(on && !still ? 0 : value);
  const from = useRef(0);
  useEffect(() => {
    const start = from.current;
    from.current = value;
    if (!on || still || start === value) { setNow(value); return; }
    const step = value % 100 ? 1 : 100;
    let id = 0, t0 = 0;
    const tick = (t: number) => {
      t0 ||= t;
      const p = Math.min(1, (t - t0) / 700);
      setNow(p === 1 ? value : Math.round((start + (value - start) * (1 - (1 - p) ** 3)) / step) * step);
      if (p < 1) id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [value, on, still]);
  return on && !still ? now : value;
}
