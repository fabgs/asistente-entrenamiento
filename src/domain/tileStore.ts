/**
 * The map tiles kept on the phone (1.7.0, PLAN.md §6.8 «Mapa sin cobertura»): every tile a map of the
 * app shows is saved, so the same map is there later without coverage. Nothing is fetched ahead:
 * OpenStreetMap's tile policy forbids downloading tiles the user is not looking at, and asks to keep
 * those seen at least a week.
 */
export interface TileId {
  zoom: number;
  x: number;
  y: number;
}

/** The file of a tile: «17_64512_50331.png». */
export const tileFileName = ({ zoom, x, y }: TileId): string => `${zoom}_${x}_${y}.png`;

export function parseTileFileName(name: string): TileId | null {
  const match = /^(\d+)_(\d+)_(\d+)\.png$/.exec(name);
  if (!match) return null;
  const [zoom, x, y] = [Number(match[1]), Number(match[2]), Number(match[3])];
  return zoom <= 22 && x < 2 ** zoom && y < 2 ** zoom ? { zoom, x, y } : null;
}

/** A kept tile is fetched again, when there is a connection, once it is this old; meanwhile it is shown. */
export const TILE_STALE_MS = 30 * 24 * 3600 * 1000;

export const isStaleTile = (savedAt: number, now: number): boolean => now - savedAt > TILE_STALE_MS;

/** What the kept tiles may take, and what a clean-up leaves so it does not run with every new tile. */
export const TILE_STORE_MAX_BYTES = 60_000_000;
export const TILE_STORE_TRIM_BYTES = 48_000_000;

export interface KeptFile {
  name: string;
  bytes: number;
  /** When it was saved, or fetched again. */
  savedAt: number;
}

/**
 * The files to delete once the store is over its limit: the oldest first, until it is down to `trim`.
 * A tile in use is fetched again every month, so the oldest are those of maps no longer looked at.
 */
export function tilesToDelete(files: readonly KeptFile[], max = TILE_STORE_MAX_BYTES, trim = TILE_STORE_TRIM_BYTES): string[] {
  let total = files.reduce((sum, f) => sum + f.bytes, 0);
  if (total <= max) return [];
  const names: string[] = [];
  for (const file of [...files].sort((a, b) => a.savedAt - b.savedAt || (a.name < b.name ? -1 : 1))) {
    if (total <= trim) break;
    names.push(file.name);
    total -= file.bytes;
  }
  return names;
}

/** A piece of a tile, in a grid of `parts` × `parts`. */
export interface TilePiece {
  tile: TileId;
  parts: number;
  col: number;
  row: number;
}

/**
 * How to draw a tile that is neither kept nor reachable from others that are:
 * - `up`: a piece of a kept tile of a shallower zoom (up to `maxUp` levels), to enlarge: blurred, but
 *   a map. It is what a route opened at home gives the walk, whose map is a little further in.
 * - `down`: the kept tiles of the next zoom that make it up, each a quarter; some may be missing.
 */
export type TileSubstitute = { kind: 'up'; piece: TilePiece } | { kind: 'down'; quarters: { tile: TileId; col: number; row: number }[] };

export function tileSubstitute(tile: TileId, kept: (tile: TileId) => boolean, maxUp = 3): TileSubstitute | null {
  for (let up = 1; up <= maxUp && up <= tile.zoom; up++) {
    const parts = 2 ** up;
    const above = { zoom: tile.zoom - up, x: Math.floor(tile.x / parts), y: Math.floor(tile.y / parts) };
    if (kept(above)) return { kind: 'up', piece: { tile: above, parts, col: tile.x % parts, row: tile.y % parts } };
  }
  const quarters = [0, 1, 2, 3]
    .map((i) => ({ col: i % 2, row: Math.floor(i / 2) }))
    .map(({ col, row }) => ({ tile: { zoom: tile.zoom + 1, x: tile.x * 2 + col, y: tile.y * 2 + row }, col, row }))
    .filter((q) => kept(q.tile));
  return quarters.length > 0 ? { kind: 'down', quarters } : null;
}
