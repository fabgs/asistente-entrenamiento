import type { Db } from '../db';
import { DEMO_SEED } from '../demoSeed';
import { loadMuscleWeek, loadPlanWarnings } from '../repositories/muscles';
import { loadRecords } from '../repositories/records';
import { listRoutines, listSlots, type Slot } from '../repositories/routines';
import { addLooseExercise, finishSession, getSession, listSets, logSet, sessionSlots, setWeightToday, startSession, updateSessionState } from '../repositories/sessions';
import { listChangesForSession } from '../repositories/weightChanges';
import { getSettings, toProgressionSettings } from '../repositories/settings';
import { importSeed } from '../seed';
import { createTestDb } from './testDb';
import { planWarningText } from '@/domain/planWarnings';
import { setsPerWeek, totalSets } from '@/domain/muscles';

const NOW = new Date(2026, 11, 1, 7, 0);
const TODAY = '2026-12-01';

async function seeded(): Promise<{ db: Db; slots: Slot[]; routineId: number }> {
  const db = await createTestDb();
  await importSeed(db, DEMO_SEED, NOW);
  const routines = await listRoutines(db);
  const slots = (await Promise.all(routines.map((r) => listSlots(db, r.id)))).flat();
  return { db, slots, routineId: routines[0].id };
}

/** What one set of `reps` adds to the kilos moved: the volume of its summary. */
const expectedKg = (slot: Slot, reps: number) =>
  slot.unit === 'seconds' || !slot.weightKg ? 0 : slot.weightKg * reps * (slot.exercisePair ? 2 : 1);

describe('kilos moved in Récords (1.6.0)', () => {
  it('adds each work set with its pair of dumbbells, in the totals and in its year', async () => {
    const { db, slots, routineId } = await seeded();
    const before = await loadRecords(db, TODAY);

    const loaded = slots.filter((s) => s.weightKg && s.unit !== 'seconds');
    const pair = loaded.find((s) => s.exercisePair);
    const perSide = loaded.find((s) => s.perSide);
    const plain = loaded.find((s) => !s.exercisePair && !s.perSide);
    const picked = [pair, perSide, plain].filter((s): s is Slot => s !== undefined);
    expect(picked.length).toBeGreaterThanOrEqual(2);

    const id = await startSession(db, routineId, NOW);
    for (const slot of picked) await logSet(db, id, slot, 10, NOW.getTime() + 60_000);
    await finishSession(db, id, toProgressionSettings(await getSettings(db)), NOW.getTime() + 3_600_000);

    const after = await loadRecords(db, TODAY);
    const added = picked.reduce((sum, slot) => sum + expectedKg(slot, 10), 0);
    expect(added).toBeGreaterThan(0);
    expect(after.totals.kg - before.totals.kg).toBeCloseTo(added);
    const year = (r: typeof after) => r.years.find((y) => y.year === '2026')?.kg ?? 0;
    expect(year(after) - year(before)).toBeCloseTo(added);
  });
});

describe('plan warnings from the database (1.6.0)', () => {
  it('reads the routines, their days and the cardio of the Excel plan', async () => {
    const { db } = await seeded();
    const titles = (await loadPlanWarnings(db)).map((w) => planWarningText(w).title);
    // Since 1.6.1 the Australianas count for the upper back, not the rear delts (exercemus).
    expect(titles).toEqual([
      'Isquios, solo el martes',
      'Sprints + Bouncing el miércoles, tras isquios el martes',
    ]);
  });
});

describe('Constancia from the database (1.6.0)', () => {
  it('counts the work sets of each week since the first workout', async () => {
    const { db, slots, routineId } = await seeded();
    const id = await startSession(db, routineId, NOW);
    await logSet(db, id, slots[0], 10, NOW.getTime() + 60_000);
    await logSet(db, id, slots[0], 9, NOW.getTime() + 180_000);
    await finishSession(db, id, toProgressionSettings(await getSettings(db)), NOW.getTime() + 3_600_000);

    const data = await loadMuscleWeek(db, TODAY);
    const perWeek = setsPerWeek(data.byDate, data.weeks, data.musclesOf);
    // This week, the one going on, has the two sets; it is also what «Esta semana» counts.
    expect(data.weeks[data.weeks.length - 1].current).toBe(true);
    expect(perWeek[perWeek.length - 1]).toBe(2);
    expect(perWeek[perWeek.length - 1]).toBe(totalSets(data.done));
  });
});

describe('«Hacer otra cosa» (1.6.0)', () => {
  const slotsOf = async (db: Db, id: number) => {
    const session = (await getSession(db, id))!;
    return sessionSlots(db, session, await listSets(db, id));
  };

  it('adds an exercise only for today to a routine workout, without touching the routine', async () => {
    const { db, slots, routineId } = await seeded();
    const own = slots.filter((s) => s.routineId === routineId);
    const other = slots.find((s) => s.routineId !== routineId)!;
    const id = await startSession(db, routineId, NOW);

    expect(await addLooseExercise(db, id, other.id)).toBe(true);
    let list = await slotsOf(db, id);
    expect(list.map((s) => s.id)).toEqual([...own.map((s) => s.id), other.id]);
    expect(list[list.length - 1].extra).toBe(true);
    expect(list.slice(0, -1).every((s) => !s.extra)).toBe(true);

    // Left without a set, it is gone.
    await updateSessionState(db, id, { currentSlotId: null });
    expect((await slotsOf(db, id)).map((s) => s.id)).toEqual(own.map((s) => s.id));

    // With sets it stays, after the routine's, and the routine is still the same.
    await addLooseExercise(db, id, other.id);
    await logSet(db, id, other, 10, NOW.getTime() + 60_000);
    await updateSessionState(db, id, { currentSlotId: null });
    list = await slotsOf(db, id);
    expect(list.map((s) => s.id)).toEqual([...own.map((s) => s.id), other.id]);
    await finishSession(db, id, toProgressionSettings(await getSettings(db)), NOW.getTime() + 3_600_000);
    expect((await listSlots(db, routineId)).map((s) => s.id)).toEqual(own.map((s) => s.id));
  });

  it('uses a weight only for today: shown and logged, the slot keeps its own and no suggestion comes of it', async () => {
    const { db, slots, routineId } = await seeded();
    const slot = slots.find((s) => s.routineId === routineId && s.weightKg && s.progression === 'load' && s.target.kind === 'range')!;
    const own = slot.weightKg!;
    const id = await startSession(db, routineId, NOW);
    await setWeightToday(db, id, slot.id, own - 5);

    const today = (await slotsOf(db, id)).find((s) => s.id === slot.id)!;
    expect(today).toMatchObject({ weightKg: own - 5, todayOnly: true, routineWeightKg: own });

    // Well above the range: with its own weight it would say «Subir».
    const reps = slot.target.kind === 'range' ? slot.target.max + 4 : 20;
    for (let i = 0; i < slot.sets; i++) await logSet(db, id, today, reps, NOW.getTime() + (i + 1) * 60_000);
    expect((await listSets(db, id)).every((s) => s.weightKg === own - 5)).toBe(true);
    await finishSession(db, id, toProgressionSettings(await getSettings(db)), NOW.getTime() + 3_600_000);

    expect((await listChangesForSession(db, id)).filter((c) => c.slotId === slot.id)).toEqual([]);
    expect((await listSlots(db, routineId)).find((s) => s.id === slot.id)!.weightKg).toBe(own);
  });

  it('takes the weight of today away again', async () => {
    const { db, slots, routineId } = await seeded();
    const slot = slots.find((s) => s.routineId === routineId && s.weightKg)!;
    const id = await startSession(db, routineId, NOW);
    await setWeightToday(db, id, slot.id, 0);
    expect((await getSession(db, id))!.weightToday).toEqual({ [slot.id]: 0 });
    await setWeightToday(db, id, slot.id, undefined);
    expect((await getSession(db, id))!.weightToday).toEqual({});
    expect((await slotsOf(db, id)).find((s) => s.id === slot.id)!.todayOnly).toBeUndefined();
  });
});
