import {
  isStaleTile,
  parseTileFileName,
  TILE_STALE_MS,
  tileFileName,
  tilesToDelete,
  tileSubstitute,
  type KeptFile,
  type TileId,
} from '../tileStore';

const key = (t: TileId) => `${t.zoom}/${t.x}/${t.y}`;
const keeping = (...tiles: TileId[]) => {
  const keys = new Set(tiles.map(key));
  return (t: TileId) => keys.has(key(t));
};

describe('the file of a tile', () => {
  it('round-trips', () => {
    const tile = { zoom: 17, x: 64512, y: 50331 };
    expect(tileFileName(tile)).toBe('17_64512_50331.png');
    expect(parseTileFileName(tileFileName(tile))).toEqual(tile);
    expect(parseTileFileName('0_0_0.png')).toEqual({ zoom: 0, x: 0, y: 0 });
  });

  it('is not any other file', () => {
    for (const name of ['17_64512_50331.png.part', 'foto.png', '17_64512.png', '-1_0_0.png', '2_4_0.png', '2_0_9.png', '99_1_1.png', '']) {
      expect(parseTileFileName(name)).toBeNull();
    }
  });
});

describe('isStaleTile', () => {
  it('is stale after a month', () => {
    const saved = Date.UTC(2026, 11, 1);
    expect(isStaleTile(saved, saved)).toBe(false);
    expect(isStaleTile(saved, saved + TILE_STALE_MS)).toBe(false);
    expect(isStaleTile(saved, saved + TILE_STALE_MS + 1)).toBe(true);
    expect(TILE_STALE_MS).toBeGreaterThanOrEqual(7 * 24 * 3600 * 1000); // the policy: at least a week
  });
});

describe('tilesToDelete', () => {
  const file = (name: string, bytes: number, savedAt: number): KeptFile => ({ name, bytes, savedAt });

  it('deletes nothing under the limit', () => {
    expect(tilesToDelete([file('a', 40, 1), file('b', 60, 2)], 100, 80)).toEqual([]);
    expect(tilesToDelete([], 100, 80)).toEqual([]);
  });

  it('deletes the oldest until it is down to the trim size', () => {
    const files = [file('new', 30, 9), file('old', 30, 1), file('mid', 30, 5), file('older', 30, 2)];
    // 120 over 100: down to 80 or less takes two.
    expect(tilesToDelete(files, 100, 80)).toEqual(['old', 'older']);
    expect(tilesToDelete(files, 100, 30)).toEqual(['old', 'older', 'mid']);
    expect(tilesToDelete(files, 100, 0)).toEqual(['old', 'older', 'mid', 'new']);
  });

  it('breaks a tie by name, so it does not depend on the order they are listed in', () => {
    const files = [file('b', 60, 1), file('a', 60, 1)];
    expect(tilesToDelete(files, 100, 60)).toEqual(['a']);
    expect(tilesToDelete([...files].reverse(), 100, 60)).toEqual(['a']);
  });

  it('has a default limit with room between the two sizes', () => {
    const big = Array.from({ length: 70 }, (_, i) => file(`t${i}`, 1_000_000, i));
    const gone = tilesToDelete(big);
    expect(gone.length).toBe(22);
    expect(gone[0]).toBe('t0');
  });
});

describe('tileSubstitute', () => {
  const tile = { zoom: 17, x: 1001, y: 2002 };

  it('is nothing with nothing kept around', () => {
    expect(tileSubstitute(tile, () => false)).toBeNull();
    expect(tileSubstitute(tile, keeping({ zoom: 16, x: 501, y: 1001 }, { zoom: 17, x: 1002, y: 2002 }))).toBeNull();
  });

  it('takes the quarter of the tile above', () => {
    const above = { zoom: 16, x: 500, y: 1001 };
    expect(tileSubstitute(tile, keeping(above))).toEqual({ kind: 'up', piece: { tile: above, parts: 2, col: 1, row: 0 } });
  });

  it('goes up to three levels, the nearest first', () => {
    const two = { zoom: 15, x: 250, y: 500 };
    const three = { zoom: 14, x: 125, y: 250 };
    expect(tileSubstitute(tile, keeping(two, three))).toEqual({ kind: 'up', piece: { tile: two, parts: 4, col: 1, row: 2 } });
    expect(tileSubstitute(tile, keeping(three))).toEqual({ kind: 'up', piece: { tile: three, parts: 8, col: 1, row: 2 } });
    expect(tileSubstitute(tile, keeping({ zoom: 13, x: 62, y: 125 }))).toBeNull();
    expect(tileSubstitute(tile, keeping(two), 1)).toBeNull();
  });

  it('does not go above the world', () => {
    expect(tileSubstitute({ zoom: 1, x: 1, y: 0 }, keeping({ zoom: 0, x: 0, y: 0 }))).toEqual({
      kind: 'up',
      piece: { tile: { zoom: 0, x: 0, y: 0 }, parts: 2, col: 1, row: 0 },
    });
    expect(tileSubstitute({ zoom: 0, x: 0, y: 0 }, () => false)).toBeNull();
  });

  it('is made of the tiles below when none above is kept, with those there are', () => {
    const below = (col: number, row: number) => ({ zoom: 18, x: 2002 + col, y: 4004 + row });
    expect(tileSubstitute(tile, keeping(below(0, 0), below(1, 0), below(0, 1), below(1, 1)))).toEqual({
      kind: 'down',
      quarters: [
        { tile: below(0, 0), col: 0, row: 0 },
        { tile: below(1, 0), col: 1, row: 0 },
        { tile: below(0, 1), col: 0, row: 1 },
        { tile: below(1, 1), col: 1, row: 1 },
      ],
    });
    expect(tileSubstitute(tile, keeping(below(1, 1)))).toEqual({ kind: 'down', quarters: [{ tile: below(1, 1), col: 1, row: 1 }] });
  });

  it('prefers the one above, which covers it whole', () => {
    const above = { zoom: 16, x: 500, y: 1001 };
    expect(tileSubstitute(tile, keeping(above, { zoom: 18, x: 2002, y: 4004 }))?.kind).toBe('up');
  });
});
