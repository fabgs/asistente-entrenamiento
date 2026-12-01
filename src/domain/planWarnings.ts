/**
 * Avisos del plan (1.6.0, PLAN.md §6.7): what the weekly plan does that the evidence advises against,
 * shown in the editor of the routines involved. Pure, from the routines, their days and the cardio.
 */
import { MUSCLE_KEYS, muscleLabel, setShare, type ExerciseMuscles, type Muscle } from './muscles';
import { normalizeForSearch } from './format';
import { WEEKDAY_NAMES } from './schedule';
import type { IsoWeekday } from './types';

/**
 * Sets that make a day count as training a muscle (a set as secondary is half). With 2, the curls of
 * the biceps on Monday and the chin-ups that work them as secondary on Thursday are two days, but one
 * single-leg hip thrust (3 sets, hamstrings as secondary: 1,5) is not a hamstrings day.
 */
export const TRAINED_DAY_SETS = 2;

export interface PlanRoutine {
  id: number;
  weekdays: readonly IsoWeekday[];
  slots: readonly { exerciseId: number; sets: number }[];
}

export interface PlanCardio {
  name: string;
  weekday: IsoWeekday | null;
  sprint: boolean;
}

export type PlanWarning =
  | { kind: 'oneDay'; muscle: Muscle; weekday: IsoWeekday; routineIds: number[] }
  | { kind: 'sprintsAfterHamstrings'; activity: string; sprintDay: IsoWeekday; hamstringDay: IsoWeekday; routineIds: number[] };

/** A cardio activity counts as sprints if it is recorded as sprints or its name says so. */
export const isSprint = (activity: { name: string; tracking: string }): boolean =>
  activity.tracking === 'sprint' || normalizeForSearch(activity.name).includes('sprint');

const previousDay = (day: IsoWeekday): IsoWeekday => (day === 1 ? 7 : day - 1) as IsoWeekday;

/**
 * - A muscle trained on a single day of the week (TRAINED_DAY_SETS): the same sets over two days
 *   usually give more.
 * - Sprints the day after a hamstrings day: less than 24 h after eccentric work, the hamstrings are
 *   the muscle most often injured in a sprint.
 * Only muscles that some exercise of the plan trains as primary: one only ever worked as secondary
 * (the adductors in squats) is not something the plan meant to train. Muscles only ever worked a
 * little (no day reaching TRAINED_DAY_SETS) say nothing either.
 */
export function planWarnings(
  routines: readonly PlanRoutine[],
  cardio: readonly PlanCardio[],
  musclesOf: ReadonlyMap<number, ExerciseMuscles>,
): PlanWarning[] {
  const primaries = new Set<Muscle>();
  // Sets of each muscle on each day, and the routines that give them.
  const byDay = new Map<IsoWeekday, Map<Muscle, { sets: number; routines: Set<number> }>>();
  for (const routine of routines) {
    for (const day of routine.weekdays) {
      const muscles = byDay.get(day) ?? new Map<Muscle, { sets: number; routines: Set<number> }>();
      for (const slot of routine.slots) {
        const of = musclesOf.get(slot.exerciseId);
        if (!of) continue;
        for (const muscle of of.primary) primaries.add(muscle);
        for (const muscle of [...of.primary, ...of.secondary]) {
          const entry = muscles.get(muscle) ?? { sets: 0, routines: new Set<number>() };
          entry.sets += slot.sets * setShare(of, muscle);
          entry.routines.add(routine.id);
          muscles.set(muscle, entry);
        }
      }
      byDay.set(day, muscles);
    }
  }
  const trainedDays = (muscle: Muscle): IsoWeekday[] =>
    [...byDay.entries()]
      .filter(([, muscles]) => (muscles.get(muscle)?.sets ?? 0) >= TRAINED_DAY_SETS)
      .map(([day]) => day)
      .sort((a, b) => a - b);
  const routinesOn = (day: IsoWeekday, muscle: Muscle) => [...(byDay.get(day)?.get(muscle)?.routines ?? [])];

  const warnings: PlanWarning[] = [];
  for (const muscle of MUSCLE_KEYS) {
    if (!primaries.has(muscle)) continue;
    const days = trainedDays(muscle);
    if (days.length === 1) warnings.push({ kind: 'oneDay', muscle, weekday: days[0], routineIds: routinesOn(days[0], muscle) });
  }
  const hamstringDays = trainedDays('hamstrings');
  for (const activity of cardio) {
    if (!activity.sprint || activity.weekday === null) continue;
    const before = previousDay(activity.weekday);
    if (!hamstringDays.includes(before)) continue;
    warnings.push({
      kind: 'sprintsAfterHamstrings',
      activity: activity.name,
      sprintDay: activity.weekday,
      hamstringDay: before,
      routineIds: routinesOn(before, 'hamstrings'),
    });
  }
  return warnings;
}

const day = (d: IsoWeekday) => WEEKDAY_NAMES[d].toLowerCase();

/** What a warning says: a short title and why. */
export function planWarningText(warning: PlanWarning): { title: string; detail: string } {
  if (warning.kind === 'oneDay') {
    return {
      title: `${muscleLabel(warning.muscle)}, solo el ${day(warning.weekday)}`,
      detail: 'Todas sus series de la semana van en un día. Repartidas en dos, las mismas series suelen rendir más.',
    };
  }
  return {
    title: `${warning.activity} el ${day(warning.sprintDay)}, tras isquios el ${day(warning.hamstringDay)}`,
    detail:
      'Menos de 24 h después de trabajar los isquios, siguen cansados, y son el músculo que más se lesiona al esprintar. Mejor dejar un día entre medias.',
  };
}
