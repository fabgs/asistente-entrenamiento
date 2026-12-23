import type { ProgressionSettings } from '@/domain/types';
import type { Db } from '../db';
import { DEMO_SEED } from '../demoSeed';
import { exportBackup, parseBackup, restoreBackup, wipeAllData } from '../maintenance';
import { MIGRATIONS } from '../migrations';
import { listPostponements, postponeRoutine, undoPostponement } from '../repositories/postponements';
import { archiveRoutine, createRoutine, setRoutineOnWeekday, setRoutineWeekdays } from '../repositories/routines';
import { discardSession, finishSession, startSession } from '../repositories/sessions';
import { getSettings, toProgressionSettings } from '../repositories/settings';
import { importSeed } from '../seed';
import { createTestDb } from './testDb';

// 2026-12-21 is a Monday.
const [MON, TUE, WED, THU, , SAT] = Array.from({ length: 6 }, (_, i) => `2026-12-${21 + i}`);

async function withRoutine(): Promise<{ db: Db; id: number; settings: ProgressionSettings }> {
  const db = await createTestDb();
  await importSeed(db, DEMO_SEED, new Date(2026, 11, 21));
  const id = await createRoutine(db, 'Torso');
  await setRoutineWeekdays(db, id, [1]);
  return { db, id, settings: toProgressionSettings(await getSettings(db)) };
}

const moves = async (db: Db) => (await listPostponements(db)).map((p) => [p.from, p.to]);

describe('putting a routine off (1.8.10)', () => {
  it('is saved, changed and undone', async () => {
    const { db, id } = await withRoutine();
    await postponeRoutine(db, id, MON, TUE);
    await postponeRoutine(db, id, MON, WED);
    expect(await listPostponements(db)).toEqual([{ routineId: id, from: MON, to: WED }]);
    await postponeRoutine(db, id, WED, SAT);
    await undoPostponement(db, id, WED);
    expect(await moves(db)).toEqual([[MON, WED]]);
    await expect(postponeRoutine(db, id, WED, WED)).rejects.toThrow();
  });

  it('forgets what was put off weeks ago', async () => {
    const { db, id } = await withRoutine();
    await postponeRoutine(db, id, '2026-11-30', '2026-12-01');
    await postponeRoutine(db, id, '2026-12-07', '2026-12-08');
    await postponeRoutine(db, id, MON, TUE);
    expect(await moves(db)).toEqual([['2026-12-07', '2026-12-08'], [MON, TUE]]);
  });

  it('trained before its new day, it is not due that day any more', async () => {
    const { db, id, settings } = await withRoutine();
    await postponeRoutine(db, id, MON, WED);
    await postponeRoutine(db, id, WED, SAT);
    // Discarded, nothing changes.
    await discardSession(db, await startSession(db, id, new Date(2026, 11, 24, 18, 0)));
    expect(await moves(db)).toEqual([[MON, WED], [WED, SAT]]);
    await finishSession(db, await startSession(db, id, new Date(2026, 11, 24, 18, 0)), settings);
    expect(await moves(db)).toEqual([[MON, WED]]);
  });

  it('trained on its new day, or another routine trained, it stays as it was', async () => {
    const { db, id, settings } = await withRoutine();
    const other = await createRoutine(db, 'Pierna');
    await postponeRoutine(db, id, MON, WED);
    await finishSession(db, await startSession(db, other, new Date(2026, 11, 22, 18, 0)), settings);
    await finishSession(db, await startSession(db, id, new Date(2026, 11, 23, 18, 0)), settings);
    expect(await moves(db)).toEqual([[MON, WED]]);
  });

  it('goes away with the day it came from, the whole chain, and not with another', async () => {
    const { db, id } = await withRoutine();
    await setRoutineWeekdays(db, id, [1, 5]);
    await postponeRoutine(db, id, MON, WED);
    await postponeRoutine(db, id, WED, THU);
    await setRoutineOnWeekday(db, id, 5, false);
    expect(await moves(db)).toHaveLength(2);
    await setRoutineWeekdays(db, id, [2]);
    expect(await moves(db)).toEqual([]);
  });

  it('goes away when the routine is archived', async () => {
    const { db, id } = await withRoutine();
    await postponeRoutine(db, id, MON, WED);
    await archiveRoutine(db, id);
    expect(await moves(db)).toEqual([]);
  });
});

describe('migration 23', () => {
  it('adds the table and leaves the rest as it was', async () => {
    const db = await createTestDb({ upTo: 22 });
    await db.runAsync("INSERT INTO routine (name, position) VALUES ('Torso', 0)");
    await db.runAsync('INSERT INTO routine_weekday (routine_id, weekday) VALUES (1, 1)');
    await db.execAsync(MIGRATIONS[22]);
    expect(await listPostponements(db)).toEqual([]);
    expect(await db.getAllAsync('SELECT routine_id, weekday FROM routine_weekday')).toHaveLength(1);
  });

  it('goes in the copy, and one of before is restored with nothing put off', async () => {
    const { db, id } = await withRoutine();
    await postponeRoutine(db, id, MON, WED);
    const copy = JSON.stringify(await exportBackup(db));
    await wipeAllData(db);
    await restoreBackup(db, parseBackup(copy));
    expect(await listPostponements(db)).toEqual([{ routineId: id, from: MON, to: WED }]);

    const old = parseBackup(copy);
    old.schemaVersion = 22;
    delete old.tables.routine_postponement;
    await restoreBackup(db, old);
    expect(await listPostponements(db)).toEqual([]);
  });
});
