import { useEffect, useRef, useState } from 'react';
import { Image, View } from 'react-native';
import type { Tile } from '@/domain/mapView';
import { tileSubstitute } from '@/domain/tileStore';
import { dropTile, fetchTile, isTileKept, keptTileUri, refreshIfStale } from '@/services/tileStore';

/** A tile that could not be downloaded is asked for again this often while its map is on screen. */
const RETRY_MS = 20_000;

/**
 * A tile of a map, drawn from its file on the phone (1.7.0): downloaded the first time a map shows
 * it and kept, so the map is there without coverage. Until it is, or when it cannot be, what other
 * kept tiles show of its place, coarser or in part (see tileSubstitute).
 */
export function MapTile({
  tile,
  bleed,
  onSettled,
  onKept,
}: {
  tile: Tile;
  /** How much larger than its place it is drawn, under its neighbours (see TILE_BLEED). */
  bleed: number;
  /** Once, when it has drawn or it is known it will not for now (for capturing the map as an image). */
  onSettled?: () => void;
  /** When it has just been saved. */
  onKept?: () => void;
}) {
  const { zoom, x, y, left, top, size } = tile;
  const [, redraw] = useState(0);
  const [failed, setFailed] = useState(false);
  const kept = isTileKept(tile);
  const substitute = kept ? null : tileSubstitute(tile, isTileKept);
  const pieces = substitute === null ? 0 : substitute.kind === 'up' ? 1 : substitute.quarters.length;

  const settled = useRef(false);
  const drawn = useRef(0);
  const dropped = useRef(false);
  const settle = () => {
    if (settled.current) return;
    settled.current = true;
    onSettled?.();
  };

  useEffect(() => {
    const id = { zoom, x, y };
    if (kept) {
      refreshIfStale(id);
      return;
    }
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const attempt = () => {
      void fetchTile(id).then((ok) => {
        if (!alive) return;
        if (ok) {
          redraw((n) => n + 1);
          onKept?.();
        } else {
          setFailed(true);
          timer = setTimeout(attempt, RETRY_MS);
        }
      });
    };
    attempt();
    return () => {
      alive = false;
      clearTimeout(timer);
    };
    // onKept only tells: a new function on every draw of the map must not start the download again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kept, zoom, x, y]);

  // Without it for now: settled once what stands for it has drawn.
  useEffect(() => {
    if (!kept && failed && drawn.current >= pieces) settle();
  });

  const box = { position: 'absolute', left, top, width: size + bleed, height: size + bleed } as const;

  if (kept) {
    return (
      <Image
        source={{ uri: keptTileUri(tile) }}
        style={box}
        onLoadEnd={settle}
        onError={() => {
          // A damaged file: downloaded again, once.
          if (dropped.current) return;
          dropped.current = true;
          dropTile(tile);
          redraw((n) => n + 1);
        }}
      />
    );
  }
  if (substitute === null) return null;

  const pieceDrawn = () => {
    drawn.current += 1;
    if (failed && drawn.current >= pieces) settle();
  };
  if (substitute.kind === 'up') {
    const { piece } = substitute;
    return (
      <View style={[box, { overflow: 'hidden' }]}>
        <Image
          source={{ uri: keptTileUri(piece.tile) }}
          onLoadEnd={pieceDrawn}
          style={{
            position: 'absolute',
            left: -piece.col * size,
            top: -piece.row * size,
            width: size * piece.parts + bleed,
            height: size * piece.parts + bleed,
          }}
        />
      </View>
    );
  }
  const half = size / 2;
  return (
    <View style={box}>
      {substitute.quarters.map((q) => (
        <Image
          key={`${q.col}/${q.row}`}
          source={{ uri: keptTileUri(q.tile) }}
          onLoadEnd={pieceDrawn}
          style={{ position: 'absolute', left: q.col * half, top: q.row * half, width: half + bleed, height: half + bleed }}
        />
      ))}
    </View>
  );
}
