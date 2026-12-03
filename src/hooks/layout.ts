import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ComponentRef } from 'react';
import type { LayoutChangeEvent, View } from 'react-native';

/** When to measure again a view whose size has not come yet. */
const RETRY_MS = [100, 400, 1000, 2500];

/**
 * The size of a view that draws by it (a map, a chart): `ref` and `onLayout` go on that view.
 *
 * `onLayout` alone is not enough (1.6.2): on the iPhone a route once opened with its map and its
 * chart empty, and stayed so. React Native marks a size as told before it looks for who to tell it
 * to; if the view is not among the mounted ones yet, the event is dropped and never sent again
 * while the size stays the same. So the view is also measured as it mounts (the layout is already
 * known then, which saves the first empty frame too) and, while no size has come, a few times more.
 */
export function useLayoutSize() {
  const ref = useRef<ComponentRef<typeof View>>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const take = useCallback((width: number, height: number) => {
    setSize((s) => (s.width === width && s.height === height ? s : { width, height }));
  }, []);
  const measure = useCallback(() => {
    ref.current?.measure((_x, _y, width, height) => {
      if (width > 0) take(width, height);
    });
  }, [take]);

  useLayoutEffect(measure, [measure]);
  const known = size.width > 0;
  useEffect(() => {
    if (known) return;
    const timers = RETRY_MS.map((ms) => setTimeout(measure, ms));
    return () => timers.forEach(clearTimeout);
  }, [known, measure]);

  const onLayout = useCallback((e: LayoutChangeEvent) => take(e.nativeEvent.layout.width, e.nativeEvent.layout.height), [take]);
  return { ref, onLayout, width: size.width, height: size.height };
}
