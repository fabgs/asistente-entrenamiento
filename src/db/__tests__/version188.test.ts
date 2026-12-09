import type { Db } from '../db';
import { DEMO_SEED } from '../demoSeed';
import { loadExerciseRecords, loadRecords, loadYearRecords, trainedExerciseCount } from '../repositories/records';
import { listRoutines, listSlots, type Slot } from '../repositories/routines';
import { finishSession, logSet, startSession } from '../repositories/sessions';
import { getSettings, toProgressionSettings } from '../repositories/settings';
import { importSeed } from '../seed';
import { createTestDb } from './testDb';
import { latestRecords } from '@/domain/records';

const TODAY = '2026-12-01';

async function seeded(): Promise<{ db: Db; slot: Slot; routineId: number }> {
  const db = await createTestDb();
  await importSeed(db, DEMO_SEED, new Date(2026, 10, 1, 7, 0));
  const routine = (await listRoutines(db))[0];
  const slot = (await listSlots(db, routine.id)).find((s) => s.weightKg && s.unit === 'reps')!;
  return { db, slot, routineId: routine.id };
}

const DAYS = [3, 10, 17, 24];
/** More than anything in the seed: the last workout holds the best set of the exercise. */
const HEAVY_KG = 500;

/** A workout of the routine on a day of November 2026, with `sets` sets of the slot; the last day, heavy. */
async function workout(db: Db, routineId: number, slot: Slot, day: number, sets: number): Promise<void> {
  const at = new Date(2026, 10, day, 7, 0);
  const id = await startSession(db, routineId, at);
  const current = { ...slot, weightKg: day === DAYS[DAYS.length - 1] ? HEAVY_KG : slot.weightKg };
  for (let i = 0; i < sets; i += 1) await logSet(db, id, current, 8, at.getTime() + (i + 1) * 120_000);
  await finishSession(db, id, toProgressionSettings(await getSettings(db)), at.getTime() + 3_600_000);
}

describe('the lists of exercises and the year of Récords (1.8.8)', () => {
  it('lists the exercises with sets as Récords does, and counts them', async () => {
    const { db, slot, routineId } = await seeded();
    const before = await trainedExerciseCount(db);
    for (const day of DAYS) await workout(db, routineId, slot, day, 2);

    const lists = await loadExerciseRecords(db);
    const records = await loadRecords(db, TODAY);
    expect(lists).toEqual({ routines: records.routines, others: records.others });
    expect(await trainedExerciseCount(db)).toBe(lists.routines.length + lists.others.length);
    expect(await trainedExerciseCount(db)).toBeGreaterThanOrEqual(Math.max(1, before));

    const row = lists.routines.find((r) => r.exerciseId === slot.exerciseId)!;
    expect(row.best).toMatchObject({ kind: 'load', kg: HEAVY_KG, reps: 8, date: '2026-11-24' });
    // The three workouts before it, and those of the seed if it brings any.
    expect(row.sessionsBefore).toBeGreaterThanOrEqual(3);
    expect(latestRecords([...lists.routines, ...lists.others], 1)).toEqual([row]);
  });

  it('gives one year: its totals, its months, its records and the most trained', async () => {
    const { db, slot, routineId } = await seeded();
    const before = await loadYearRecords(db, '2026', TODAY);
    for (const day of DAYS) await workout(db, routineId, slot, day, 3);
    const year = await loadYearRecords(db, '2026', TODAY);
    const all = await loadRecords(db, TODAY);
    const row = all.years.find((y) => y.year === '2026')!;

    expect(year.totals.workouts - before.totals.workouts).toBe(4);
    expect(year.totals.sets - before.totals.sets).toBe(12);
    expect(year.totals.reps - before.totals.reps).toBe(96);
    // The same figures as its row in «Por año».
    expect(year.totals).toMatchObject({ workouts: row.workouts, sets: row.sets, perWeek: row.perWeek });
    expect(year.totals.kg).toBeCloseTo(row.kg);

    const november = year.months.find((m) => m.month === 11)!;
    const novemberBefore = before.months.find((m) => m.month === 11) ?? { workouts: 0, sets: 0, kg: 0 };
    expect(november.workouts - novemberBefore.workouts).toBe(4);
    expect(november.sets - novemberBefore.sets).toBe(12);
    expect(year.months.reduce((sum, m) => sum + m.workouts, 0)).toBe(year.totals.workouts);
    expect(year.months.reduce((sum, m) => sum + m.kg, 0)).toBeCloseTo(year.totals.kg);

    expect(year.bests[0]).toMatchObject({ exerciseId: slot.exerciseId, best: { kg: HEAVY_KG, date: '2026-11-24' } });
    expect(year.bests.every((b) => b.best.date.startsWith('2026-'))).toBe(true);
    expect(year.mostTrained.length).toBeLessThanOrEqual(5);
    expect(year.mostTrained.find((m) => m.exerciseId === slot.exerciseId)).toMatchObject({ name: slot.exerciseName });
  });

  it('a year without workouts is empty', async () => {
    const { db } = await seeded();
    expect(await loadYearRecords(db, '2019', TODAY)).toEqual({
      totals: { workouts: 0, sets: 0, reps: 0, kg: 0, perWeek: 0 },
      months: [],
      bests: [],
      mostTrained: [],
      walks: [],
    });
  });
});
