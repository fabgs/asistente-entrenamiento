import type { ExerciseMuscles, Muscle } from '../muscles';
import { workoutKind, workoutKinds } from '../workoutKind';

const primary = (...muscles: Muscle[]): ExerciseMuscles => ({ primary: muscles, secondary: [] });

// The user's exercises, by id.
const DIPS = 1;
const PULL_UPS = 2;
const PUSH_UPS = 3;
const ROW = 4;
const LATERAL_RAISES = 5;
const CURL = 6;
const SPLIT_SQUAT = 7;
const ROMANIAN_DEADLIFT = 8;
const CALVES = 9;
const TOES_TO_BAR = 10;
const UNKNOWN = 11;

const MUSCLES = new Map<number, ExerciseMuscles>([
  [DIPS, { primary: ['chest'], secondary: ['triceps', 'front_delts'] }],
  [PULL_UPS, { primary: ['lats'], secondary: ['biceps'] }],
  [PUSH_UPS, primary('chest')],
  [ROW, primary('lats', 'upper_back')],
  [LATERAL_RAISES, primary('side_delts')],
  [CURL, primary('biceps')],
  [SPLIT_SQUAT, primary('quads', 'glutes')],
  [ROMANIAN_DEADLIFT, primary('hamstrings', 'glutes')],
  [CALVES, primary('calves')],
  [TOES_TO_BAR, primary('abs')],
]);

const kindOf = (...sets: [exerciseId: number, sets: number][]) =>
  workoutKind(
    sets.map(([exerciseId, n]) => ({ exerciseId, sets: n })),
    MUSCLES,
  );

describe('workoutKind (1.6.4)', () => {
  it('the «Torso» days of the user, half pushing and half pulling, are Torso', () => {
    // Día 1: Torso (Empuje Pesado + Tirón Volumen).
    expect(kindOf([DIPS, 3], [PULL_UPS, 3], [PUSH_UPS, 4], [ROW, 3], [LATERAL_RAISES, 3], [CURL, 3])).toBe('upper');
    // Cut short, with more pushing than pulling done: 5 of 8 is not three quarters.
    expect(kindOf([DIPS, 3], [PUSH_UPS, 2], [PULL_UPS, 3], [LATERAL_RAISES, 3], [CURL, 3])).toBe('upper');
  });

  it('a day that pushes or pulls three quarters of the time is Empuje or Tirón', () => {
    expect(kindOf([DIPS, 4], [PUSH_UPS, 4], [LATERAL_RAISES, 3])).toBe('push');
    expect(kindOf([PULL_UPS, 4], [ROW, 4], [CURL, 3])).toBe('pull');
    expect(kindOf([DIPS, 3], [PUSH_UPS, 3], [ROW, 2])).toBe('push');
    expect(kindOf([DIPS, 1], [PULL_UPS, 3])).toBe('pull');
  });

  it('curls and lateral raises are neither: on their own they are Torso', () => {
    expect(kindOf([CURL, 3], [LATERAL_RAISES, 3])).toBe('upper');
  });

  it('legs and hip together are Pierna, with a few sets of abs at the end too', () => {
    // Día 2: Pierna y Core.
    expect(kindOf([SPLIT_SQUAT, 3], [ROMANIAN_DEADLIFT, 3], [CALVES, 3], [TOES_TO_BAR, 2])).toBe('legs');
    expect(kindOf([ROMANIAN_DEADLIFT, 4])).toBe('legs');
    // A set of pull-ups before the squats does not make it a full body day.
    expect(kindOf([SPLIT_SQUAT, 3], [CALVES, 3], [PULL_UPS, 2])).toBe('legs');
  });

  it('both halves of the body, neither with three quarters, are Cuerpo completo', () => {
    expect(kindOf([DIPS, 3], [PULL_UPS, 3], [SPLIT_SQUAT, 3])).toBe('full');
    expect(kindOf([PUSH_UPS, 4], [CALVES, 4])).toBe('full');
  });

  it('the core counts only when it is most of the workout', () => {
    expect(kindOf([TOES_TO_BAR, 4])).toBe('core');
    expect(kindOf([TOES_TO_BAR, 4], [DIPS, 2])).toBe('core');
    expect(kindOf([TOES_TO_BAR, 3], [DIPS, 3])).toBe('push');
  });

  it('without sets of exercises with muscles there is nothing to tell', () => {
    expect(kindOf()).toBeNull();
    expect(kindOf([UNKNOWN, 5])).toBeNull();
    // Exercises without muscles add nothing to either side.
    expect(kindOf([UNKNOWN, 9], [SPLIT_SQUAT, 3])).toBe('legs');
  });

  it('tells the kind of each session, leaving out those without one', () => {
    const kinds = workoutKinds(
      [
        { key: 10, exerciseId: DIPS, sets: 3 },
        { key: 11, exerciseId: SPLIT_SQUAT, sets: 3 },
        { key: 10, exerciseId: PUSH_UPS, sets: 3 },
        { key: 12, exerciseId: UNKNOWN, sets: 3 },
      ],
      MUSCLES,
    );
    expect([...kinds]).toEqual([
      [10, 'push'],
      [11, 'legs'],
    ]);
  });
});
