import { CATALOG_MUSCLE_FIXES, CATALOG_MUSCLES, hasMuscles, type ExerciseMuscles } from '@/domain/muscles';
import type { Db } from '../db';
import { exportBackup, restoreBackup } from '../maintenance';
import { EXERCISE_MUSCLE_DEFAULTS, migrate } from '../migrations';
import { getExerciseMuscles, setExerciseMuscles } from '../repositories/muscles';
import { importSeed } from '../seed';
import { SEED } from '../seedData';
import { createTestDb } from './testDb';

const NOW = new Date(2026, 11, 2, 7, 0);

const idOf = async (db: Db, name: string) =>
  (await db.getFirstAsync<{ id: number }>('SELECT id FROM exercise WHERE name = ?', name))!.id;

const FLOOR_PRESS: ExerciseMuscles = { primary: ['triceps'], secondary: ['chest', 'front_delts'] };
const FLOOR_PRESS_BEFORE: ExerciseMuscles = { primary: ['chest'], secondary: ['front_delts', 'triceps'] };

// The muscles come back in the order of MUSCLE_KEYS.

/** A phone on 1.6.0: the catalog with the muscles of migration 9. */
async function phoneOn160(): Promise<Db> {
  const db = await createTestDb({ upTo: 18 });
  for (const [name] of CATALOG_MUSCLES) await db.runAsync("INSERT INTO exercise (name, type) VALUES (?, 'bodyweight')", name);
  await db.execAsync(EXERCISE_MUSCLE_DEFAULTS);
  return db;
}

describe('muscles of exercemus (1.6.1, migration 19)', () => {
  it('fix catalog exercises, each with a primary muscle and none twice', () => {
    for (const [name, primary, secondary] of CATALOG_MUSCLE_FIXES) {
      expect({ name, inCatalog: CATALOG_MUSCLES.some(([catalogName]) => catalogName === name) }).toEqual({ name, inCatalog: true });
      expect(hasMuscles({ primary, secondary })).toBe(true);
      expect(new Set([...primary, ...secondary]).size).toBe(primary.length + secondary.length);
    }
  });

  it('come with a new install; the other exercises keep those of migration 9', async () => {
    const db = await createTestDb();
    await importSeed(db, SEED, NOW);
    expect(await getExerciseMuscles(db, await idOf(db, 'Floor Press con barra'))).toEqual(FLOOR_PRESS);
    expect(await getExerciseMuscles(db, await idOf(db, 'Peso Muerto Rumano barra'))).toEqual({
      primary: ['hamstrings'],
      secondary: ['lower_back', 'glutes'],
    });
    expect(await getExerciseMuscles(db, await idOf(db, 'Hip Thrust a 1 pierna'))).toEqual({ primary: ['glutes'], secondary: ['hamstrings'] });
  });

  it('replace only the muscles nobody edited', async () => {
    const db = await phoneOn160();
    const id = (name: string) => idOf(db, name);
    // Edited: one more muscle, one less, nothing at all; the Búlgara as it came.
    await setExerciseMuscles(db, await id('Australianas (homb post)'), { primary: ['upper_back', 'rear_delts'], secondary: ['biceps', 'traps'] });
    await setExerciseMuscles(db, await id('Peso Muerto Rumano barra'), { primary: ['hamstrings', 'glutes'], secondary: ['lower_back'] });
    await setExerciseMuscles(db, await id('Zancadas caminando'), { primary: [], secondary: [] });

    await migrate(db);

    expect(await getExerciseMuscles(db, await id('Floor Press con barra'))).toEqual(FLOOR_PRESS);
    expect(await getExerciseMuscles(db, await id('Sentadilla Búlgara lastrada'))).toEqual({ primary: ['quads'], secondary: ['hamstrings', 'glutes'] });
    expect(await getExerciseMuscles(db, await id('Australianas (homb post)'))).toEqual({
      primary: ['upper_back', 'rear_delts'],
      secondary: ['traps', 'biceps'],
    });
    expect(await getExerciseMuscles(db, await id('Peso Muerto Rumano barra'))).toEqual({ primary: ['hamstrings', 'glutes'], secondary: ['lower_back'] });
    expect(await getExerciseMuscles(db, await id('Zancadas caminando'))).toEqual({ primary: [], secondary: [] });
    expect(await getExerciseMuscles(db, await id('Dominadas pronas'))).toEqual({ primary: ['lats'], secondary: ['upper_back', 'biceps'] });
  });

  it('reach a restored copy made before them, never one made after', async () => {
    const source = await createTestDb();
    await importSeed(source, SEED, NOW);
    const floor = await idOf(source, 'Floor Press con barra');
    await setExerciseMuscles(source, floor, FLOOR_PRESS_BEFORE);
    const backup = await exportBackup(source, NOW);

    const target = await createTestDb();
    await restoreBackup(target, { ...backup, schemaVersion: 18 });
    expect(await getExerciseMuscles(target, floor)).toEqual(FLOOR_PRESS);

    // Made on 1.6.1: those muscles were chosen in the editor.
    await restoreBackup(target, backup);
    expect(await getExerciseMuscles(target, floor)).toEqual(FLOOR_PRESS_BEFORE);
  });
});
