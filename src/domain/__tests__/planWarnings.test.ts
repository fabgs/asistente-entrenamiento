import { CATALOG_MUSCLES, type ExerciseMuscles } from '../muscles';
import { isSprint, planWarnings, planWarningText, type PlanCardio, type PlanRoutine } from '../planWarnings';
import type { IsoWeekday } from '../types';
import seed from '../../../data/seed/seed.json';

/** The catalog's exercises by name, with their muscles, ids in the order of the catalog. */
const ids = new Map(CATALOG_MUSCLES.map(([name], i) => [name, i + 1]));
const musclesOf = new Map<number, ExerciseMuscles>(CATALOG_MUSCLES.map(([, primary, secondary], i) => [i + 1, { primary, secondary }]));

/** The user's plan, as it came from the Excel. */
const seedRoutines: PlanRoutine[] = seed.routines.map((r, i) => ({
  id: i + 1,
  weekdays: r.weekdays as IsoWeekday[],
  slots: r.slots.map((s) => ({ exerciseId: ids.get(s.exercise) ?? -1, sets: s.sets })),
}));
const seedCardio: PlanCardio[] = seed.cardio.map((c) => ({
  name: c.name,
  weekday: c.weekday as IsoWeekday,
  sprint: isSprint({ name: c.name, tracking: 'check' }),
}));

describe('plan warnings (1.6.0)', () => {
  it('on the plan of the Excel: rear delts and hamstrings on one day, and Wednesday sprints after them', () => {
    const warnings = planWarnings(seedRoutines, seedCardio, musclesOf);
    // The adductors are only ever secondary (squats, lunges): not a muscle the plan means to train.
    expect(warnings.map((w) => planWarningText(w).title)).toEqual([
      'Hombro posterior, solo el jueves',
      'Isquios, solo el martes',
      'Sprints + Bouncing el miércoles, tras isquios el martes',
    ]);
    // Each points at the routine that trains them: «Día 3» the rear delts, «Día 2» the hamstrings.
    expect(warnings.map((w) => w.routineIds)).toEqual([[3], [2], [2]]);
  });

  it('counts a day only from 2 sets, a set as secondary being half', () => {
    const curl = ids.get('Curl bíceps barra Z')!;
    const chinUps = ids.get('Dominadas supinas lastradas')!;
    const monday: PlanRoutine = { id: 1, weekdays: [1], slots: [{ exerciseId: curl, sets: 3 }] };
    // Chin-ups work the biceps as secondary: 3 sets are 1,5, not a biceps day; 4 are 2.
    const thursday = (sets: number): PlanRoutine => ({ id: 2, weekdays: [4], slots: [{ exerciseId: chinUps, sets }] });
    const biceps = (sets: number) => planWarnings([monday, thursday(sets)], [], musclesOf).filter((w) => w.kind === 'oneDay' && w.muscle === 'biceps');
    expect(biceps(3)).toHaveLength(1);
    expect(biceps(4)).toHaveLength(0);
  });

  it('wraps from Sunday to Monday, and leaves out activities without a day', () => {
    const rdl = ids.get('Peso Muerto Rumano barra')!;
    const sunday: PlanRoutine = { id: 7, weekdays: [7], slots: [{ exerciseId: rdl, sets: 3 }] };
    const warnings = planWarnings(
      [sunday],
      [
        { name: 'Sprints', weekday: 1, sprint: true },
        { name: 'Sprints', weekday: null, sprint: true },
        { name: 'Caminar', weekday: 1, sprint: false },
      ],
      musclesOf,
    );
    expect(warnings.filter((w) => w.kind === 'sprintsAfterHamstrings')).toEqual([
      { kind: 'sprintsAfterHamstrings', activity: 'Sprints', sprintDay: 1, hamstringDay: 7, routineIds: [7] },
    ]);
  });

  it('knows sprints by how they are recorded or by name', () => {
    expect(isSprint({ name: 'HIIT', tracking: 'sprint' })).toBe(true);
    expect(isSprint({ name: 'Sprints + Bouncing', tracking: 'check' })).toBe(true);
    expect(isSprint({ name: 'SPRINT en cuesta', tracking: 'gps' })).toBe(true);
    expect(isSprint({ name: 'Caminar', tracking: 'gps' })).toBe(false);
  });

  it('says nothing about an empty plan', () => {
    expect(planWarnings([], [], musclesOf)).toEqual([]);
  });
});
