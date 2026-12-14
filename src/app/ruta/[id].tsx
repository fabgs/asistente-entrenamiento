import { useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MapExplorer, kmMarks } from '@/components/MapExplorer';
import { TrackChart } from '@/components/TrackChart';
import { AppText, FloatingButton, IconButton, Loading, Value } from '@/components/ui';
import { updateSettings } from '@/db/repositories/settings';
import { activeMs, distanceAlong, positionAtDistance } from '@/domain/gps';
import { walkMetric, walkSnapshot } from '@/domain/walkStats';
import { useDb, useNow } from '@/hooks/data';
import { useCardioSession, useFollowedRoute } from '@/hooks/walk';
import { colors, radius, spacing } from '@/theme';

/** Height of the chart in the open sheet. */
const CHART_H = 140;

/** A walk full screen: the interactive map (MapExplorer) over the chart, in sync. */
export default function RouteExplorerScreen() {
  const { id, modo } = useLocalSearchParams<{ id: string; modo?: string }>();
  const db = useDb();
  const { data, reload } = useCardioSession(Number(id));
  const live = !!data?.points;
  const now = useNow(live ? 1000 : 60_000);
  const insets = useSafeAreaInsets();
  const [cursorD, setCursorD] = useState<number | null>(null);
  const [select, setSelect] = useState<{ d: number; key: number } | undefined>();
  const [open, setOpen] = useState(false);
  const [sheetHeight, setSheetHeight] = useState(0);
  const [following, setFollowing] = useState(true);

  // The route and the chart change with each read of the points (every 3 s while recording).
  const lastFix = data?.points?.at(-1)?.t ?? 0;
  const walk = useMemo(() => (data ? walkSnapshot(data.session, data.points, lastFix) : null), [data, lastFix]);
  const kms = useMemo(() => (walk ? kmMarks(walk.segments, walk.samples.at(-1)?.d ?? 0) : []), [walk]);

  // While walking, what is left of the followed route; a finished walk shows only itself.
  const guide = useFollowedRoute(live && data?.followed ? { route: data.followed, state: data.session.followState } : null);

  if (data === undefined) return <Loading />;
  if (data === null || !walk) return null;

  const cursor = cursorD === null ? null : positionAtDistance(walk.segments, cursorD);
  const unit = data.settings.distanceUnit;
  const hasChart = walk.samples.length > 2;

  const chevron = (
    <IconButton
      icon={open ? 'chevron-down' : 'chevron-up'}
      size={20}
      label={open ? 'Plegar la gráfica' : 'Desplegar la gráfica'}
      onPress={() => setOpen(!open)}
    />
  );

  return (
    <MapExplorer
      segments={walk.segments}
      guide={guide?.ahead}
      kms={kms}
      cursor={cursor}
      initialMode={modo === '3d' ? '3d' : undefined}
      follow={live && following}
      onUserMove={() => setFollowing(false)}
      onFit={() => setFollowing(false)}
      onTap={(p) => {
        const d = distanceAlong(walk.segments, p);
        if (d === null) return;
        setCursorD(d);
        setSelect({ d, key: Date.now() });
      }}
      bottomInset={sheetHeight}>
      {(offline) => (
        <>
          {live && !following && !offline ? (
            <View style={[styles.recenter, { bottom: sheetHeight + spacing.md }]} pointerEvents="box-none">
              <FloatingButton pill icon="crosshairs-gps" text="Recentrar" label="Volver a tu posición" onPress={() => setFollowing(true)} />
            </View>
          ) : null}

          {hasChart || live ? (
            <View
              style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, spacing.md) }]}
              onLayout={(e) => setSheetHeight(e.nativeEvent.layout.height)}>
              {live && !open ? (
                <View style={styles.liveRow}>
                  {(['distance', 'time', 'pace'] as const).map((m) => {
                    const numbers = { ...walk.numbers, activeMs: activeMs(data.session, now) };
                    const t = walkMetric(m, numbers, unit);
                    return (
                      <View key={m} style={styles.liveCell}>
                        <AppText variant="label" numberOfLines={1}>
                          {t.label}
                        </AppText>
                        <Value value={t.value} unit={t.unit} size="metric" />
                      </View>
                    );
                  })}
                  {chevron}
                </View>
              ) : (
                <TrackChart
                  samples={walk.samples}
                  average={live ? { ...walk.numbers, activeMs: activeMs(data.session, now) } : walk.numbers}
                  unit={unit}
                  metric={data.settings.cardioChart}
                  onMetric={(m) => updateSettings(db, { cardioChart: m }).then(reload)}
                  height={CHART_H}
                  live={live}
                  plot={open}
                  select={select}
                  accessory={chevron}
                  onCursor={(p) => setCursorD(p?.d ?? null)}
                />
              )}
            </View>
          ) : null}
        </>
      )}
    </MapExplorer>
  );
}

const styles = StyleSheet.create({
  recenter: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.card,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
  },
  liveRow: { flexDirection: 'row', alignItems: 'center', minHeight: 64 },
  liveCell: { flex: 1, gap: 2 },
});
