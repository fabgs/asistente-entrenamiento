import { router, Stack } from 'expo-router';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { InteractiveMap, type MapLayer, type MapMode, type MapStatus } from '@/components/InteractiveMap';
import { AppText, Button, EmptyState, FloatingButton, Segmented } from '@/components/ui';
import { positionAtDistance, type LatLon } from '@/domain/gps';
import { routeLengthM } from '@/domain/routes';
import { colors, radius, spacing } from '@/theme';

const TOAST_MS = 1500;

// While the app is open, the map opens again in the last mode used.
let lastMode: MapMode = '2d';

export type KmMark = LatLon & { km: number };

/** The marks at each whole km of the line, up to `totalM` (a walk counts its metres as its profile does). */
export function kmMarks(segments: LatLon[][], totalM = routeLengthM(segments)): KmMark[] {
  return Array.from({ length: Math.floor(totalM / 1000) }, (_, i) => {
    const p = positionAtDistance(segments, (i + 1) * 1000);
    return p ? { ...p, km: i + 1 } : null;
  }).filter((k) => k !== null);
}

/**
 * A line full screen (a walk, 1.4.x; a saved route, 1.8.9): the interactive map (2D/3D, map or
 * satellite) with its back button, its controls and the states of loading and of no connection.
 * What goes over its bottom (the chart of a walk, «Recentrar») comes as `children`, told whether
 * the map is offline; `bottomInset` is the height it covers.
 */
export function MapExplorer({
  segments,
  guide,
  kms,
  cursor = null,
  initialMode,
  follow = false,
  onUserMove,
  onFit,
  onTap,
  bottomInset = 0,
  children,
}: {
  segments: LatLon[][];
  guide?: LatLon[][];
  /** The km marks; by default, every km of the line. */
  kms?: KmMark[];
  cursor?: LatLon | null;
  /** «3D» from the button of the small map; otherwise the last mode used. */
  initialMode?: MapMode;
  follow?: boolean;
  onUserMove?: () => void;
  /** «Ver toda la ruta» was tapped. */
  onFit?: () => void;
  onTap?: (p: LatLon) => void;
  bottomInset?: number;
  children?: (offline: boolean) => ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const [mode, setModeState] = useState<MapMode>(initialMode ?? lastMode);
  const [layer, setLayer] = useState<MapLayer>('map');
  const [status, setStatus] = useState<MapStatus>('loading');
  const [attempt, setAttempt] = useState(0);
  const [recenter, setRecenter] = useState(0);
  const [north, setNorth] = useState(0);
  const [turned, setTurned] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
    },
    [],
  );
  const lineKms = useMemo(() => kms ?? kmMarks(segments), [kms, segments]);

  const offline = status === 'offline';
  const setMode = (m: MapMode) => {
    lastMode = m;
    setModeState(m);
  };
  const toggleLayer = () => {
    const next = layer === 'map' ? 'satellite' : 'map';
    setLayer(next);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast(next === 'map' ? 'Mapa' : 'Satélite');
    toastTimer.current = setTimeout(() => setToast(null), TOAST_MS);
  };

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ headerShown: false }} />
      <InteractiveMap
        key={attempt}
        segments={segments}
        guide={guide}
        cursor={cursor}
        kms={lineKms}
        mode={offline ? '2d' : mode}
        layer={offline ? 'map' : layer}
        topInset={insets.top + 56}
        bottomInset={bottomInset}
        recenterKey={recenter}
        northKey={north}
        follow={follow}
        onStatus={setStatus}
        onCamera={({ bearing, pitch }) => setTurned(Math.abs(bearing) > 1 || (mode === '2d' && pitch > 1))}
        onUserMove={onUserMove}
        onTap={onTap}
      />

      {/* Keeps the status bar readable over light tiles. */}
      <Svg pointerEvents="none" width="100%" height={insets.top + 64} style={styles.topShade}>
        <Defs>
          <LinearGradient id="shade" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={colors.bg} stopOpacity={0.75} />
            <Stop offset="1" stopColor={colors.bg} stopOpacity={0} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#shade)" />
      </Svg>

      {status === 'loading' ? (
        <View style={[styles.state, { bottom: bottomInset }]} pointerEvents="none">
          <ActivityIndicator color={colors.primary} />
          <AppText variant="caption">{mode === '3d' ? 'Cargando relieve…' : 'Cargando mapa…'}</AppText>
        </View>
      ) : offline ? (
        <View style={[styles.state, styles.offline, { bottom: bottomInset }]}>
          <EmptyState
            icon="wifi-off"
            title="Sin conexión"
            text="El mapa interactivo necesita internet."
            action={
              <Button
                kind="secondary"
                title="Reintentar"
                onPress={() => {
                  setStatus('loading');
                  setAttempt(attempt + 1);
                }}
              />
            }
          />
        </View>
      ) : null}

      <View style={[styles.back, { top: insets.top + spacing.sm }]}>
        <FloatingButton icon="arrow-left" label="Volver" onPress={() => router.back()} />
      </View>
      {offline ? null : (
        <View style={[styles.controls, { top: insets.top + spacing.sm }]} pointerEvents="box-none">
          <Segmented
            onMap
            options={[
              { value: '2d', label: '2D' },
              { value: '3d', label: '3D' },
            ]}
            value={mode}
            onChange={setMode}
            style={styles.modes}
          />
          <FloatingButton icon="layers-outline" label={layer === 'map' ? 'Ver satélite' : 'Ver mapa'} onPress={toggleLayer} />
          <FloatingButton
            icon="fit-to-screen-outline"
            label="Ver toda la ruta"
            onPress={() => {
              onFit?.();
              setRecenter(recenter + 1);
            }}
          />
          {turned ? <FloatingButton icon="compass-outline" label="Norte arriba" onPress={() => setNorth(north + 1)} /> : null}
        </View>
      )}

      {toast ? (
        <View style={[styles.state, { bottom: bottomInset }]} pointerEvents="none">
          <View style={styles.toast}>
            <AppText variant="bodySm" weight="600">
              {toast}
            </AppText>
          </View>
        </View>
      ) : null}

      {children?.(offline)}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  topShade: { position: 'absolute', top: 0, left: 0 },
  back: { position: 'absolute', left: spacing.sm },
  controls: { position: 'absolute', right: spacing.sm, alignItems: 'flex-end', gap: spacing.sm },
  modes: { width: 96 },
  state: { position: 'absolute', top: 0, left: 0, right: 0, alignItems: 'center', justifyContent: 'center', gap: spacing.sm },
  offline: { backgroundColor: colors.bg },
  toast: {
    backgroundColor: colors.overlay,
    borderColor: colors.overlayBorder,
    borderWidth: 1,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
});
