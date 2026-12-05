import { Directory, File, Paths } from 'expo-file-system';
import { osmTileUrl, TILE_USER_AGENT } from '@/domain/mapView';
import { isStaleTile, parseTileFileName, TILE_STORE_MAX_BYTES, tileFileName, tilesToDelete, type KeptFile, type TileId } from '@/domain/tileStore';

/**
 * The map tiles kept on the phone (PLAN.md §6.8 «Mapa sin cobertura», 1.7.0). The maps of the app
 * (RouteMap) draw every tile from its file here, and a tile is downloaded only when a map shows it:
 * the same map is there later without coverage. In the app's documents and not in its cache, which
 * the system empties when it likes.
 */
const FOLDER = ['tiles'] as const;
/** Downloads at once. */
const PARALLEL = 4;
/** After a failure nothing is asked for this long: without coverage every tile of a map would fail one after another. */
const PAUSE_MS = 10_000;
/** A PNG is never smaller; an empty file is a download cut short. */
const MIN_BYTES = 67;
const PART = '.part';
const STRAY_PART_MS = 3_600_000;

function folder(): Directory {
  const dir = new Directory(Paths.document, ...FOLDER);
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  return dir;
}

let base: string | null = null;
const uriOf = (name: string): string => {
  base ??= folder().uri.replace(/\/?$/, '/');
  return base + name;
};

/** What is known of each tile in this run: a map asks on every draw. */
const known = new Map<string, boolean>();

export function isTileKept(tile: TileId): boolean {
  const name = tileFileName(tile);
  let kept = known.get(name);
  if (kept === undefined) {
    try {
      kept = Paths.info(uriOf(name)).exists;
    } catch {
      kept = false;
    }
    known.set(name, kept);
  }
  return kept;
}

/** The file of a kept tile, for an `Image`. */
export const keptTileUri = (tile: TileId): string => uriOf(tileFileName(tile));

let active = 0;
const waiting: (() => void)[] = [];

function queued<T>(work: () => Promise<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const run = () => {
      active++;
      work()
        .then(resolve, reject)
        .finally(() => {
          active--;
          waiting.shift()?.();
        });
    };
    if (active < PARALLEL) run();
    else waiting.push(run);
  });
}

const inFlight = new Map<string, Promise<boolean>>();
let pausedUntil = 0;
/** What the folder takes, counted once and then added to with each download. */
let storeBytes: number | null = null;

function download(tile: TileId): Promise<boolean> {
  const name = tileFileName(tile);
  const running = inFlight.get(name);
  if (running) return running;
  const task = queued(async () => {
    if (Date.now() < pausedUntil) return false;
    const part = new File(folder(), name + PART);
    try {
      await File.downloadFileAsync(osmTileUrl(tile.zoom, tile.x, tile.y), part, {
        headers: { 'User-Agent': TILE_USER_AGENT },
        idempotent: true,
      });
      const bytes = part.size;
      if (bytes < MIN_BYTES) throw new Error('Empty tile');
      await part.move(new File(folder(), name), { overwrite: true });
      known.set(name, true);
      added(bytes);
      return true;
    } catch {
      // No coverage is the usual reason, and not worth a warning for every tile.
      pausedUntil = Date.now() + PAUSE_MS;
      try {
        if (part.exists) part.delete();
      } catch {
        // It is overwritten the next time.
      }
      return false;
    }
  }).finally(() => inFlight.delete(name));
  inFlight.set(name, task);
  return task;
}

/** Has the tile on the phone, downloading it if it is not: false when it could not (no coverage). */
export function fetchTile(tile: TileId): Promise<boolean> {
  return isTileKept(tile) ? Promise.resolve(true) : download(tile);
}

const checkedAge = new Set<string>();

/** A kept tile a map is showing: downloaded again if it is old (once a run), keeping the old one if that fails. */
export function refreshIfStale(tile: TileId, now = Date.now()): void {
  const name = tileFileName(tile);
  if (checkedAge.has(name)) return;
  checkedAge.add(name);
  try {
    const savedAt = new File(uriOf(name)).lastModified;
    if (savedAt !== null && isStaleTile(savedAt, now)) void download(tile);
  } catch {
    // Shown as it is.
  }
}

/** A kept tile that does not draw (a damaged file): deleted, to download it again. */
export function dropTile(tile: TileId): void {
  const name = tileFileName(tile);
  known.set(name, false);
  try {
    const file = new File(uriOf(name));
    if (file.exists) file.delete();
  } catch {
    // The next download overwrites it.
  }
}

function added(bytes: number): void {
  storeBytes = storeBytes === null ? tileStoreBytes() : storeBytes + bytes;
  if (storeBytes > TILE_STORE_MAX_BYTES) trim();
}

/** Over the limit: the oldest tiles go (see tilesToDelete), and what a cut download left behind. */
function trim(now = Date.now()): void {
  try {
    const files: KeptFile[] = [];
    for (const entry of folder().list()) {
      if (!(entry instanceof File)) continue;
      const savedAt = entry.lastModified ?? 0;
      if (parseTileFileName(entry.name)) files.push({ name: entry.name, bytes: entry.size, savedAt });
      else if (!inFlight.has(entry.name.slice(0, -PART.length)) && now - savedAt > STRAY_PART_MS) entry.delete();
    }
    for (const name of tilesToDelete(files)) {
      new File(uriOf(name)).delete();
      known.set(name, false);
    }
    storeBytes = tileStoreBytes();
  } catch (e) {
    console.warn('Could not trim the kept map tiles', e);
  }
}

/** What the kept maps take on the phone. */
export function tileStoreBytes(): number {
  try {
    return folder().size ?? 0;
  } catch {
    return 0;
  }
}

/** Deletes every kept tile: the maps are saved again as they are seen with a connection. */
export function clearTileStore(): void {
  const dir = new Directory(Paths.document, ...FOLDER);
  if (dir.exists) dir.delete();
  known.clear();
  checkedAge.clear();
  storeBytes = 0;
}
