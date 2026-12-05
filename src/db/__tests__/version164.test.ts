import { eatenDay } from '@/domain/diet';
import type { Db } from '../db';
import { DEMO_SEED } from '../demoSeed';
import { exportBackup, restoreBackup } from '../maintenance';
import {
  addEatenFood,
  dietLogOn,
  eatenDays,
  listDietItems,
  listFoods,
  removeDietItem,
  removeLogged,
  restoreLogged,
  setEaten,
  setLoggedGrams,
} from '../repositories/diet';
import { sessionKinds } from '../repositories/muscles';
import { listRoutines, listSlots } from '../repositories/routines';
import { finishSession, logSet, logWarmupSet, startSession } from '../repositories/sessions';
import { getSettings, toProgressionSettings } from '../repositories/settings';
import { importSeed } from '../seed';
import { createTestDb } from './testDb';

const NOW = new Date(2026, 11, 5, 7, 0);
const T0 = NOW.getTime();
const TODAY = '2026-12-05';
const THURSDAY = '2026-12-03';
const LAST_MONTH = '2026-11-18';

async function seeded(): Promise<Db> {
  const db = await createTestDb();
  await importSeed(db, DEMO_SEED, NOW);
  return db;
}

/** Does every set of a routine and finishes it; `only` keeps the exercises whose name it accepts. */
async function train(db: Db, routineIndex: number, at: number, only: (name: string) => boolean = () => true): Promise<number> {
  const routine = (await listRoutines(db))[routineIndex];
  const id = await startSession(db, routine.id, new Date(at));
  let t = at;
  for (const slot of (await listSlots(db, routine.id)).filter((s) => only(s.exerciseName))) {
    for (let i = 0; i < slot.sets; i++) await logSet(db, id, slot, 8, ++t);
  }
  await finishSession(db, id, toProgressionSettings(await getSettings(db)), at + 3_600_000);
  return id;
}

describe('what a workout trained (1.6.4)', () => {
  it('tells the days of the plan apart by their sets', async () => {
    const db = await seeded();
    const torso = await train(db, 0, T0);
    const legs = await train(db, 1, T0 + 86_400_000);
    const kinds = await sessionKinds(db);
    // Día 1: Torso (Empuje Pesado + Tirón Volumen); Día 2: Pierna y Core, with its toes to bar.
    expect(kinds.get(torso)).toBe('upper');
    expect(kinds.get(legs)).toBe('legs');
  });

  it('follows what was done, not the routine it was done from', async () => {
    const db = await seeded();
    // Only the dips and the push-ups of the torso day: a pushing day.
    const pushing = await train(db, 0, T0, (name) => /Fondos|Flexiones/.test(name));
    expect((await sessionKinds(db)).get(pushing)).toBe('push');
  });

  it('counts neither the warm-ups nor a workout still going', async () => {
    const db = await seeded();
    const routine = (await listRoutines(db))[1];
    const [squat] = await listSlots(db, routine.id);
    const open = await startSession(db, routine.id, NOW);
    await logSet(db, open, squat, 8, T0 + 1);
    const warm = await startSession(db, routine.id, new Date(T0 + 10_000));
    await logWarmupSet(db, warm, squat, 10, 5, T0 + 10_001);
    await finishSession(db, warm, toProgressionSettings(await getSettings(db)), T0 + 20_000);

    const kinds = await sessionKinds(db);
    expect(kinds.has(open)).toBe(false);
    expect(kinds.has(warm)).toBe(false);
  });

  it('gives a kind to the workouts imported from the notes', async () => {
    const db = await seeded();
    const imported = await db.getAllAsync<{ id: number }>(`SELECT id FROM workout_session WHERE imported = 1 AND status = 'finished'`);
    const kinds = await sessionKinds(db);
    expect(imported.length).toBeGreaterThan(0);
    expect(imported.filter((s) => kinds.has(s.id)).length).toBe(imported.length);
  });
});

describe('«Lo comido» (1.6.4)', () => {
  const breakfastOf = async (db: Db, weekday: number) =>
    (await listDietItems(db)).filter((i) => i.planId === null && i.weekday === weekday && i.meal === 'desayuno');

  it('lists every day with something ticked, the latest first', async () => {
    const db = await seeded();
    expect(await eatenDays(db)).toEqual([]);
    const thursday = await breakfastOf(db, 4);
    const wednesday = await breakfastOf(db, 3);
    await setEaten(
      db,
      THURSDAY,
      thursday.map((i) => i.id),
      true,
      T0,
    );
    await setEaten(db, LAST_MONTH, [wednesday[0].id], true, T0);
    const food = (await listFoods(db))[0];
    await addEatenFood(db, THURSDAY, 'cena', food.id, 50, T0);

    const days = await eatenDays(db);
    expect(days.map((d) => d.date)).toEqual([THURSDAY, LAST_MONTH]);
    expect(days[0].meals).toBe(2);
    expect(days[1].meals).toBe(1);
    // The same total the day shows.
    expect(days[0].macros.kcal).toBeCloseTo(eatenDay(await dietLogOn(db, THURSDAY)).total.kcal);
    expect(days[0].macros.kcal).toBeGreaterThan(0);
  });

  it('corrects a day gone: other grams, taken away and brought back, of the plan or not', async () => {
    const db = await seeded();
    const [item] = await breakfastOf(db, 4);
    await setEaten(db, THURSDAY, [item.id], true, T0);
    const food = (await listFoods(db))[0];
    const extra = await addEatenFood(db, THURSDAY, 'cena', food.id, 50, T0);
    const tick = (await dietLogOn(db, THURSDAY)).find((e) => e.itemId === item.id)!;

    await setLoggedGrams(db, tick.id, 123);
    await setLoggedGrams(db, extra, 75);
    expect((await dietLogOn(db, THURSDAY)).map((e) => e.grams)).toEqual([123, 75]);
    // Only that day: the plan keeps its grams and today has nothing.
    expect((await breakfastOf(db, 4))[0].grams).toBe(item.grams);
    expect(await dietLogOn(db, TODAY)).toEqual([]);

    const removed = await removeLogged(db, tick.id);
    expect((await dietLogOn(db, THURSDAY)).map((e) => e.id)).toEqual([extra]);
    await restoreLogged(db, removed!);
    expect(await dietLogOn(db, THURSDAY)).toMatchObject([
      { id: tick.id, itemId: item.id, grams: 123, meal: 'desayuno' },
      { id: extra, itemId: null, grams: 75, meal: 'cena' },
    ]);
    expect(await removeLogged(db, 9999)).toBeNull();
  });

  it('brings back something whose food has left the plan meanwhile, as eaten off it', async () => {
    const db = await seeded();
    const [item] = await breakfastOf(db, 4);
    await setEaten(db, THURSDAY, [item.id], true, T0);
    const tick = (await dietLogOn(db, THURSDAY))[0];
    const removed = await removeLogged(db, tick.id);
    await removeDietItem(db, item.id, TODAY);
    await restoreLogged(db, removed!);
    expect(await dietLogOn(db, THURSDAY)).toMatchObject([{ id: tick.id, itemId: null, foodId: item.foodId, grams: item.grams }]);
  });

  it('travels in the copy with what was corrected', async () => {
    const db = await seeded();
    const [item] = await breakfastOf(db, 4);
    await setEaten(db, THURSDAY, [item.id], true, T0);
    await setLoggedGrams(db, (await dietLogOn(db, THURSDAY))[0].id, 40);
    const backup = await exportBackup(db);

    const other = await createTestDb();
    await restoreBackup(other, backup);
    expect(await eatenDays(other)).toMatchObject([{ date: THURSDAY, meals: 1 }]);
    expect((await dietLogOn(other, THURSDAY))[0].grams).toBe(40);
  });
});
