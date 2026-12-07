import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { PixelRatio, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Polyline } from 'react-native-svg';
import type { LatLon } from '@/domain/gps';
import { fitView, fitViewExact, outline, tilesFor, toScreen } from '@/domain/mapView';
import { thinSegments } from '@/domain/progress';
import { useLayoutSize } from '@/hooks/layout';
import type { Palette } from '@/domain/palette';
import { isTileKept } from '@/services/tileStore';
import { attributionType, colors, isDark, radius } from '@/theme';
import { MapTile } from './MapTile';
import { AppText, Icon } from './ui';

/** Darkens the light tiles to sit in the dark mode (the 3D map uses raster-brightness-max 0.62); the light mode shows them as they are. */
const VEIL = isDark ? 0.38 : 0;
const PHOTO_MARK = 24;
/**
 * Each tile is drawn one pixel of the screen larger, under the next one (1.6.4). Tiles sit at
 * fractions of a dp, and the layout rounds where a view starts from its own position but where it
 * ends from its position on the screen: under a parent that does not start on a whole pixel (the
 * preview of the share image, centred), some columns ended a pixel before the next one started and
 * the background showed through as a line. A map drawn smaller than it is laid out (that same
 * preview: `drawnScale`, 1.8.4) needs that much more, or its pixel becomes a part of one and the
 * line is back, as it was on the iPhone.
 */
const TILE_BLEED = 1 / PixelRatio.get();

type FitInset = { top?: number; bottom?: number; left?: number; right?: number };

/**
 * A route drawn over map tiles, which stay on the phone once seen (MapTile): without internet the
 * map is what was kept of it, and where nothing was, the line over the app background.
 * `cursor` marks a moment of the walk (from its chart); `onPress` opens the full map; `corner`
 * holds small buttons over the top-right corner.
 */
export function RouteMap({
  segments,
  height = 240,
  cursor = null,
  onPress,
  corner,
  rounded = true,
  onTilesLoaded,
  onKept,
  fitInset,
  fitPadding = 24,
  lineWidth = 5,
  veil = VEIL,
  detail = 1,
  attribution = true,
  photos = [],
  exactFit = false,
  overTiles,
  guide = [],
  guideEnds = null,
  fit = [],
  palette = colors,
  traces = [],
  maxScale,
  label,
  drawnScale = 1,
}: {
  segments: LatLon[][];
  height?: number;
  cursor?: LatLon | null;
  onPress?: () => void;
  corner?: ReactNode;
  rounded?: boolean;
  /** Called once every tile has loaded or failed (for capturing the map as an image). */
  onTilesLoaded?: () => void;
  /** Whether every tile of the map is on the phone, when that is known and when it changes. */
  onKept?: (kept: boolean) => void;
  /** Space kept free around the route (e.g. for text drawn over the map). */
  fitInset?: FitInset;
  /** Margin around the route inside that space. */
  fitPadding?: number;
  lineWidth?: number;
  /** How much the light map is darkened to sit in the dark theme. */
  veil?: number;
  /** Zoom levels the tiles come from further in, drawn smaller and so sharper (see tilesFor). */
  detail?: number;
  /** false when the screen shows «© OpenStreetMap» itself (the share image). */
  attribution?: boolean;
  /** Where the walk's photos were taken: a camera on the route. */
  photos?: LatLon[];
  /** The route fills its space exactly, between zoom levels (the share image), instead of the
   * highest whole zoom that fits. */
  exactFit?: boolean;
  /** Drawn over the tiles and under the route (the share image's fade). */
  overTiles?: ReactNode;
  /** What is left of a route being followed (1.4.9), in grey under the walk. */
  guide?: LatLon[][];
  /** Where the followed route starts (a ring, until the walker is on their way) and ends (a dot). */
  guideEnds?: { start: LatLon | null; end: LatLon } | null;
  /** Kept in view besides the walk and the guide: the whole followed route, so the map does not
   * zoom in as the part walked goes away. */
  fit?: LatLon[][];
  /** The colours it is drawn with: the share image is always dark, whatever the mode of the app. */
  palette?: Palette;
  /** Thin lines over the route: the path of each sprint over its straight (1.5.2). */
  traces?: LatLon[][];
  /** With `exactFit`, how far past the deepest zoom something very short may grow (twice by default). */
  maxScale?: number;
  /** What a screen reader says instead of «Mapa de la ruta». */
  label?: string;
  /** The scale a parent draws it at (the preview of the share image), so tiles still overlap by a pixel of the screen. */
  drawnScale?: number;
}) {
  const { ref, onLayout, width } = useLayoutSize();
  const points = segments.flat();
  const fitPoints = [...points, ...guide.flat(), ...fit.flat(), ...traces.flat()];

  return (
    <View ref={ref} style={[styles.box, !rounded && styles.square, { height }]} onLayout={onLayout}>
      {fitPoints.length === 0 ? (
        <View style={styles.empty}>
          <AppText variant="muted">Esperando la señal del GPS…</AppText>
        </View>
      ) : width > 0 ? (
        <Pressable
          onPress={onPress}
          disabled={!onPress}
          style={StyleSheet.absoluteFill}
          accessibilityRole={onPress ? 'button' : undefined}
          accessibilityLabel={label ?? (onPress ? 'Abrir el mapa a pantalla completa' : 'Mapa de la ruta')}>
          <MapContent
            segments={segments}
            points={points}
            fitPoints={fitPoints}
            guide={guide}
            guideEnds={guideEnds}
            width={width}
            height={height}
            cursor={cursor}
            onTilesLoaded={onTilesLoaded}
            onKept={onKept}
            fitInset={fitInset}
            fitPadding={fitPadding}
            lineWidth={lineWidth}
            veil={veil}
            detail={detail}
            attribution={attribution}
            photos={photos}
            exactFit={exactFit}
            overTiles={overTiles}
            colors={palette}
            traces={traces}
            maxScale={maxScale}
            tileBleed={TILE_BLEED / Math.min(1, Math.max(drawnScale, 0.1))}
          />
        </Pressable>
      ) : null}
      {corner && fitPoints.length > 0 ? <View style={styles.corner}>{corner}</View> : null}
    </View>
  );
}

function MapContent({
  segments,
  points,
  fitPoints,
  guide,
  guideEnds,
  width,
  height,
  cursor,
  onTilesLoaded,
  onKept,
  fitInset = {},
  fitPadding,
  lineWidth,
  veil,
  detail,
  attribution,
  photos,
  exactFit,
  overTiles,
  colors,
  traces,
  maxScale,
  tileBleed,
}: {
  segments: LatLon[][];
  points: LatLon[];
  fitPoints: LatLon[];
  guide: LatLon[][];
  guideEnds: { start: LatLon | null; end: LatLon } | null;
  width: number;
  height: number;
  cursor: LatLon | null;
  onTilesLoaded?: () => void;
  onKept?: (kept: boolean) => void;
  fitInset?: FitInset;
  fitPadding: number;
  lineWidth: number;
  veil: number;
  detail: number;
  attribution: boolean;
  photos: LatLon[];
  exactFit: boolean;
  overTiles?: ReactNode;
  colors: Palette;
  traces: LatLon[][];
  maxScale?: number;
  tileBleed: number;
}) {
  const { top = 0, bottom = 0, left = 0, right = 0 } = fitInset;
  const fitted = exactFit
    ? fitViewExact(fitPoints, width - left - right, height - top - bottom, fitPadding, maxScale)
    : fitView(fitPoints, width - left - right, height - top - bottom, fitPadding);
  // The fitted view is of the free space; the map starts `left` and `top` before it.
  const view = { ...fitted, originX: fitted.originX - left / fitted.scale, originY: fitted.originY - top / fitted.scale };
  const tiles = tilesFor(view, width, height, detail);
  const [settled, setSettled] = useState(0);
  const [, setSaved] = useState(0);
  const at = (p: LatLon) => toScreen(view, p);
  const start = points.length > 0 ? at(points[0]) : null;
  const end = points.length > 0 ? at(points[points.length - 1]) : null;
  const mark = cursor ? at(cursor) : null;
  const toLine = (segment: LatLon[]) => segment.map(at).map((p) => `${p.x},${p.y}`).join(' ');
  const lines = segments.map(toLine);
  const guideLines = guide.map(toLine);
  const traceLines = traces.map(toLine);
  const guideStart = guideEnds?.start ? at(guideEnds.start) : null;
  const guideEnd = guideEnds ? at(guideEnds.end) : null;
  const allSettled = tiles.length > 0 && settled >= tiles.length;
  useEffect(() => {
    if (allSettled) onTilesLoaded?.();
  }, [allSettled, onTilesLoaded]);
  const allKept = onKept ? tiles.every(isTileKept) : false;
  useEffect(() => {
    onKept?.(allKept);
  }, [allKept, onKept]);

  return (
    <>
      {tiles.map((t) => (
        <MapTile
          key={`${t.zoom}/${t.x}/${t.y}/${t.left}`}
          tile={t}
          bleed={tileBleed}
          onSettled={onTilesLoaded ? () => setSettled((n) => n + 1) : undefined}
          onKept={onKept ? () => setSaved((n) => n + 1) : undefined}
        />
      ))}
      {/* Darkens the light map so it sits in the dark mode and the route stands out. */}
      {veil > 0 ? <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.bg, opacity: veil }]} /> : null}
      {overTiles}
      <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
        {/* The followed route: a grey band, wider than the walk, so the green goes inside it. */}
        {guideLines.map((points, i) => (
          <Polyline
            key={`go${i}`}
            points={points}
            fill="none"
            stroke={colors.overlay}
            strokeWidth={lineWidth + 8}
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        ))}
        {guideLines.map((points, i) => (
          <Polyline
            key={`g${i}`}
            points={points}
            fill="none"
            stroke={colors.guide}
            strokeWidth={lineWidth + 4}
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        ))}
        {guideStart ? <Circle cx={guideStart.x} cy={guideStart.y} r={8} fill="none" stroke={colors.guide} strokeWidth={3} /> : null}
        {guideEnd ? <Circle cx={guideEnd.x} cy={guideEnd.y} r={6} fill={colors.guide} stroke={colors.overlay} strokeWidth={2} /> : null}
        {/* The outline keeps the line readable over any tile. */}
        {lines.map((points, i) => (
          <Polyline
            key={`o${i}`}
            points={points}
            fill="none"
            stroke={colors.mapCasing}
            strokeWidth={lineWidth + 4}
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        ))}
        {lines.map((points, i) => (
          <Polyline
            key={i}
            points={points}
            fill="none"
            stroke={colors.primary}
            strokeWidth={lineWidth}
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        ))}
        {start && end ? (
          <>
            <Circle cx={start.x} cy={start.y} r={6} fill={colors.bg} stroke={colors.primary} strokeWidth={3} />
            <Circle cx={end.x} cy={end.y} r={7} fill={colors.primary} stroke={colors.bg} strokeWidth={2} />
          </>
        ) : null}
        {/* Over the route: under it they would be hidden just when the GPS is right. */}
        {traceLines.map((points, i) => (
          <Polyline key={`to${i}`} points={points} fill="none" stroke={colors.mapCasing} strokeWidth={4} strokeLinejoin="round" strokeLinecap="round" />
        ))}
        {traceLines.map((points, i) => (
          <Polyline key={`t${i}`} points={points} fill="none" stroke={colors.text} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        ))}
        {/* Same mark as the chart's cursor. */}
        {mark ? (
          <>
            <Circle cx={mark.x} cy={mark.y + 1} r={10} fill={colors.bg} opacity={0.35} />
            <Circle cx={mark.x} cy={mark.y} r={7} fill={colors.text} stroke={colors.bg} strokeWidth={3} />
          </>
        ) : null}
      </Svg>
      {photos.map((p, i) => {
        const spot = at(p);
        return (
          <View key={i} pointerEvents="none" style={[styles.photo, { left: spot.x - PHOTO_MARK / 2, top: spot.y - PHOTO_MARK / 2 }]}>
            <Icon name="camera" size={13} color={colors.text} />
          </View>
        );
      })}
      {attribution ? (
        <Text style={styles.attribution} maxFontSizeMultiplier={1}>
          © OpenStreetMap
        </Text>
      ) : null}
    </>
  );
}

/** Points of a route a 48 dp thumbnail needs. */
const ROW_THUMBNAIL_POINTS = 100;

/**
 * The 48 dp outline at the start of a row of a walk or a route, centred on the 40 dp column of the
 * round icons so every title starts at the same place.
 */
export function RouteRowThumbnail({ segments }: { segments: LatLon[][] }) {
  // A long walk is thousands of points: thinned once, not on every render.
  const thin = useMemo(() => thinSegments(segments, ROW_THUMBNAIL_POINTS), [segments]);
  return (
    <View style={styles.rowThumbnail}>
      <RouteThumbnail segments={thin} size={48} />
    </View>
  );
}

/** Small outline of a route, without map tiles, for lists. */
export function RouteThumbnail({ segments, size = 56 }: { segments: LatLon[][]; size?: number }) {
  if (segments.flat().length < 2) return null;
  return (
    <View style={[styles.thumbnail, { width: size, height: size }]}>
      <Svg width={size} height={size}>
        {outline(segments, size, size).map((segment, i) => (
          <Polyline
            key={i}
            points={segment.map((p) => `${p.x},${p.y}`).join(' ')}
            fill="none"
            stroke={colors.primary}
            strokeWidth={2.5}
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        ))}
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  thumbnail: { borderRadius: radius.sm, backgroundColor: colors.cardAlt, overflow: 'hidden' },
  rowThumbnail: { width: 40, alignItems: 'center' },
  box: { borderRadius: radius.lg, overflow: 'hidden', backgroundColor: colors.cardAlt },
  square: { borderRadius: 0 },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  corner: { position: 'absolute', top: 8, right: 8, gap: 8 },
  photo: {
    position: 'absolute',
    width: PHOTO_MARK,
    height: PHOTO_MARK,
    borderRadius: PHOTO_MARK / 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.bg,
    borderWidth: 2,
    borderColor: colors.text,
  },
  attribution: {
    position: 'absolute',
    left: 6,
    bottom: 4,
    ...attributionType,
    color: colors.muted,
    backgroundColor: colors.overlay,
    paddingHorizontal: 4,
    borderRadius: 4,
  },
});
