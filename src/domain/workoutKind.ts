import { movementPattern, type ExerciseMuscles, type MovementPattern } from './muscles';

/**
 * What a workout or a routine trains, for its icon (1.6.4, PLAN.md §6.6): told from its sets, not from
 * its name. Every set counts for the movement pattern of its exercise, the one that picks the
 * exercise's own icon.
 */
export type WorkoutKind = 'push' | 'pull' | 'upper' | 'legs' | 'full' | 'core';

export const WORKOUT_KIND_LABEL: Record<WorkoutKind, string> = {
  push: 'Empuje',
  pull: 'Tirón',
  upper: 'Torso',
  legs: 'Pierna',
  full: 'Cuerpo completo',
  core: 'Core',
};

/** From this share of the sets, a workout is of one thing: three sets of four. */
const MOSTLY = 0.75;

/**
 * - **Pierna** or the upper body: three quarters of the sets are of one half of the body. A couple of
 *   sets of abs at the end do not change what the day was: the core only counts when it is most of it.
 * - The upper body is **Empuje** or **Tirón** when three quarters of its pushing and pulling sets go
 *   one way, and **Torso** otherwise (curls and lateral raises are neither: they go with the day).
 * - **Cuerpo completo**: both halves, neither with three quarters.
 * - null without sets of exercises with muscles: the plain dumbbell.
 */
export function workoutKind(
  items: Iterable<{ exerciseId: number; sets: number }>,
  musclesOf: ReadonlyMap<number, ExerciseMuscles>,
): WorkoutKind | null {
  const sets: Record<MovementPattern, number> = { push: 0, pull: 0, arms: 0, legs: 0, hinge: 0, core: 0 };
  for (const item of items) {
    const pattern = movementPattern(musclesOf.get(item.exerciseId));
    if (pattern) sets[pattern] += item.sets;
  }
  const upper = sets.push + sets.pull + sets.arms;
  const lower = sets.legs + sets.hinge;
  const body = upper + lower;
  if (sets.core > body) return 'core';
  if (body === 0) return null;
  if (lower >= body * MOSTLY) return 'legs';
  if (upper < body * MOSTLY) return 'full';
  const sided = sets.push + sets.pull;
  if (sided > 0 && sets.push >= sided * MOSTLY) return 'push';
  if (sided > 0 && sets.pull >= sided * MOSTLY) return 'pull';
  return 'upper';
}

/** The kind of each group (a session, a routine) of rows of sets: the groups without one are not there. */
export function workoutKinds<K>(
  rows: Iterable<{ key: K; exerciseId: number; sets: number }>,
  musclesOf: ReadonlyMap<number, ExerciseMuscles>,
): Map<K, WorkoutKind> {
  const groups = new Map<K, { exerciseId: number; sets: number }[]>();
  for (const row of rows) {
    const group = groups.get(row.key);
    if (group) group.push(row);
    else groups.set(row.key, [row]);
  }
  const kinds = new Map<K, WorkoutKind>();
  for (const [key, group] of groups) {
    const kind = workoutKind(group, musclesOf);
    if (kind) kinds.set(key, kind);
  }
  return kinds;
}
