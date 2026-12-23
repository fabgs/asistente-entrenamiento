import catalog from '../../../data/seed/catalog.json';
import bigCatalog from '../../../data/seed/exercise-catalog.json';
import type { Db } from '../db';
import { DEMO_SEED } from '../demoSeed';
import { exportBackup, resetData, restoreBackup } from '../maintenance';
import { EXERCISE_CATALOG, MIGRATIONS } from '../migrations';
import { hiddenCardioPresets, setCardioPresetHidden } from '../repositories/cardio';
import { listExercises } from '../repositories/exercises';
import { allExerciseMuscles } from '../repositories/muscles';
import { listSlots, listRoutines } from '../repositories/routines';
import { importSeed } from '../seed';
import { SEED } from '../seedData';
import { createTestDb } from './testDb';

const NOW = new Date(2026, 11, 6, 7, 0);
const ALL = catalog.exercises.length + bigCatalog.length;

const count = async (db: Db, table: string) => (await db.getFirstAsync<{ n: number }>(`SELECT COUNT(*) AS n FROM ${table}`))!.n;
const named = async (db: Db, name: string) =>
  db.getAllAsync<{ id: number; name: string; type: string; equipment: string | null; pair: number; archived: number }>(
    'SELECT id, name, type, equipment, pair, archived FROM exercise WHERE name = ? COLLATE NOCASE',
    name,
  );
const musclesOf = async (db: Db, id: number) =>
  (await db.getAllAsync<{ muscle: string; role: string }>('SELECT muscle, role FROM exercise_muscle WHERE exercise_id = ? ORDER BY role, muscle', id)).map(
    (m) => `${m.muscle}:${m.role}`,
  );

describe('big exercise catalog (1.8.0, migration 21)', () => {
  it('comes with a new install: every exercise with its type, equipment and muscles', async () => {
    const db = await createTestDb();
    await importSeed(db, SEED, NOW);
    const exercises = await listExercises(db);
    expect(exercises).toHaveLength(ALL);
    const muscles = await allExerciseMuscles(db);
    expect(exercises.filter((e) => !muscles.get(e.id)?.primary.length)).toEqual([]);

    const [pulldown] = await named(db, 'Jalón al pecho');
    expect(pulldown).toMatchObject({ type: 'external', equipment: 'Polea', pair: 0, archived: 0 });
    expect(await musclesOf(db, pulldown.id)).toEqual(['lats:primary', 'biceps:secondary', 'upper_back:secondary']);
    // Two dumbbells: the weight is that of each one.
    expect((await named(db, 'Press de banca con mancuernas'))[0]).toMatchObject({ equipment: 'mancuernas', pair: 1 });
    expect((await named(db, 'Curl concentrado'))[0]).toMatchObject({ equipment: 'mancuerna', pair: 0 });
    expect((await named(db, 'Flexiones'))[0]).toMatchObject({ type: 'bodyweight', equipment: 'peso_corporal' });
    // The neck is a muscle now (it had none before the catalog).
    expect(await musclesOf(db, (await named(db, 'Extensión de cuello con arnés'))[0].id)).toEqual(['neck:primary']);
  });

  it('is added to a database of version 20 without touching what the user has', async () => {
    const db = await createTestDb({ upTo: 20 });
    await importSeedBefore21(db);
    const routinesBefore = await listRoutines(db);
    const slotsBefore = await Promise.all(routinesBefore.map((r) => listSlots(db, r.id)));
    const setsBefore = await count(db, 'set_log');
    const musclesBefore = await count(db, 'exercise_muscle');
    // Their own exercises with names of the catalog: one as it is written there and without muscles,
    // one in other capitals with muscles of their own, and one archived. (SQLite only folds the capitals
    // of plain letters: «JALÓN» would not be taken for «Jalón», and both would stay.)
    const own = (await db.runAsync("INSERT INTO exercise (name, type, equipment) VALUES ('Face pull', 'external', 'Mi polea')")).lastInsertRowId;
    const shouted = (await db.runAsync("INSERT INTO exercise (name, type, equipment) VALUES ('PRESS PALLOF', 'bodyweight', NULL)")).lastInsertRowId;
    await db.runAsync("INSERT INTO exercise_muscle (exercise_id, muscle, role) VALUES (?, 'biceps', 'primary')", shouted);
    await db.runAsync("INSERT INTO exercise (name, type, equipment, archived) VALUES ('Plancha', 'bodyweight', NULL, 1)");

    await db.execAsync(MIGRATIONS[20]);

    // Everything of the catalog but those three.
    expect(await count(db, 'exercise')).toBe(ALL);
    expect(await named(db, 'Face pull')).toEqual([expect.objectContaining({ id: own, equipment: 'Mi polea' })]);
    expect(await musclesOf(db, own)).toEqual([]);
    expect(await named(db, 'Press Pallof')).toEqual([expect.objectContaining({ id: shouted, name: 'PRESS PALLOF', type: 'bodyweight' })]);
    expect(await musclesOf(db, shouted)).toEqual(['biceps:primary']);
    expect(await named(db, 'Plancha')).toEqual([expect.objectContaining({ archived: 1 })]);
    // Routines, their slots and the history are as they were.
    expect(await listRoutines(db)).toEqual(routinesBefore);
    expect(await Promise.all(routinesBefore.map((r) => listSlots(db, r.id)))).toEqual(slotsBefore);
    expect(await count(db, 'set_log')).toBe(setsBefore);
    // The muscles added are those of the new exercises, no more.
    const added = bigCatalog.filter((e) => !['Face pull', 'Press Pallof', 'Plancha'].includes(e.name));
    expect(await count(db, 'exercise_muscle')).toBe(musclesBefore + 1 + added.reduce((n, e) => n + e.primary.length + e.secondary.length, 0));
    expect(await db.getFirstAsync("SELECT name FROM sqlite_temp_master WHERE name = 'catalog_mark'")).toBeNull();
  });

  it('adds nothing the second time', async () => {
    const db = await createTestDb();
    await importSeed(db, SEED, NOW);
    const [exercises, muscles] = [await count(db, 'exercise'), await count(db, 'exercise_muscle')];
    // One the user took the muscles from stays without them.
    const [plank] = await named(db, 'Plancha');
    await db.runAsync('DELETE FROM exercise_muscle WHERE exercise_id = ?', plank.id);
    await db.execAsync(EXERCISE_CATALOG);
    expect(await count(db, 'exercise')).toBe(exercises);
    expect(await count(db, 'exercise_muscle')).toBe(muscles - 1);
  });

  it('is added to a backup made before it, and a backup made after it comes back as it was', async () => {
    const old = await createTestDb({ upTo: 20 });
    await importSeedBefore21(old);
    const backup = await exportBefore22(old);
    expect(backup.schemaVersion).toBe(20);
    expect(backup.tables.exercise).toHaveLength(22);

    const db = await createTestDb();
    await importSeed(db, SEED, NOW);
    await restoreBackup(db, backup);
    expect(await count(db, 'exercise')).toBe(ALL);
    expect(await count(db, 'set_log')).toBe(await count(old, 'set_log'));

    // With the catalog in the backup: an exercise the user archived stays archived, and none comes twice.
    const [plank] = await named(db, 'Plancha');
    await db.runAsync('UPDATE exercise SET archived = 1 WHERE id = ?', plank.id);
    const later = await exportBackup(db, NOW);
    expect(later.schemaVersion).toBe(MIGRATIONS.length);
    const other = await createTestDb();
    await importSeed(other, SEED, NOW);
    await restoreBackup(other, later);
    expect(await count(other, 'exercise')).toBe(ALL);
    expect((await named(other, 'Plancha'))[0].archived).toBe(1);
  });

  it('is there again after «borrar todo»', async () => {
    const db = await createTestDb();
    await importSeed(db, DEMO_SEED, NOW);
    await resetData(db, SEED, NOW);
    expect(await count(db, 'exercise')).toBe(ALL);
    expect(await count(db, 'routine')).toBe(0);
  });
});

describe('archived activities of the cardio catalog (1.8.0, migration 21)', () => {
  it('are kept by name, go in the backup and are none in a backup from before', async () => {
    const db = await createTestDb();
    await importSeed(db, SEED, NOW);
    expect(await hiddenCardioPresets(db)).toEqual([]);
    await setCardioPresetHidden(db, 'Surf', true);
    await setCardioPresetHidden(db, 'Bici', true);
    await setCardioPresetHidden(db, 'Petanca', true);
    expect(await hiddenCardioPresets(db)).toEqual(['Bici', 'Surf']);
    await setCardioPresetHidden(db, 'Bici', false);
    expect(await hiddenCardioPresets(db)).toEqual(['Surf']);

    const other = await createTestDb();
    await importSeed(other, SEED, NOW);
    await restoreBackup(other, await exportBackup(db, NOW));
    expect(await hiddenCardioPresets(other)).toEqual(['Surf']);

    const old = await createTestDb({ upTo: 20 });
    await importSeedBefore21(old);
    await restoreBackup(other, await exportBefore22(old));
    expect(await hiddenCardioPresets(other)).toEqual([]);
  });

  it('reads as none what is not a list of names (a backup edited by hand)', async () => {
    const db = await createTestDb();
    await importSeed(db, SEED, NOW);
    await db.runAsync("UPDATE settings SET cardio_hidden = 'Surf' WHERE id = 1");
    expect(await hiddenCardioPresets(db)).toEqual([]);
    await setCardioPresetHidden(db, 'Yoga', true);
    expect(await hiddenCardioPresets(db)).toEqual(['Yoga']);
  });
});

/** The copy a database of before 1.8.4 made: without the tables that came later, which it does not have. */
async function exportBefore22(db: Db) {
  const later = ['shopping_item', 'routine_postponement'] as const;
  for (const table of later) await db.execAsync(`CREATE TABLE ${table} (id INTEGER PRIMARY KEY)`);
  const backup = await exportBackup(db, NOW);
  for (const table of later) {
    await db.execAsync(`DROP TABLE ${table}`);
    delete backup.tables[table];
  }
  return backup;
}

/** The Excel test data as a database of version 20 had it: the seed of today minus the catalog. */
async function importSeedBefore21(db: Db) {
  await importSeed(db, DEMO_SEED, NOW);
  await db.runAsync('DELETE FROM exercise_muscle WHERE exercise_id > ?', DEMO_SEED.exercises.length);
  await db.runAsync('DELETE FROM exercise WHERE id > ?', DEMO_SEED.exercises.length);
}
