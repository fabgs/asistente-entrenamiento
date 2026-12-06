import { looseSlotIds as loose, nextPendingSlot, nextStep, setsDone, slotToOpen,
  extraSlotIds,
  parseWeightToday,
  unfinishedText,
  withWeightToday,
} from '../workoutMachine';

const slots = [
  { slotId: 1, sets: 2 },
  { slotId: 2, sets: 1 },
  { slotId: 3, sets: 2 },
];
const done = (...ids: number[]) => ids.map((slotId) => ({ slotId }));

describe('nextStep', () => {
  it('continues with the next set of the same exercise', () => {
    expect(nextStep(slots, done(1), [], 1)).toEqual({ kind: 'next_set', slotId: 1, setNumber: 2 });
  });

  it('moves to the next exercise once all sets are done', () => {
    expect(nextStep(slots, done(1, 1), [], 1)).toEqual({ kind: 'next_exercise', slotId: 2 });
  });

  it('wraps around to exercises left behind', () => {
    expect(nextStep(slots, done(3, 3), [], 3)).toEqual({ kind: 'next_exercise', slotId: 1 });
  });

  it('ignores skipped exercises', () => {
    expect(nextStep(slots, done(1, 1), [2], 1)).toEqual({ kind: 'next_exercise', slotId: 3 });
  });

  it('finishes when everything is done', () => {
    expect(nextStep(slots, done(1, 1, 2, 3, 3), [], 3)).toEqual({ kind: 'finished' });
  });

  it('counts extra sets without breaking the flow', () => {
    expect(nextStep(slots, done(2, 2), [], 2)).toEqual({ kind: 'next_exercise', slotId: 3 });
  });

  it('offers one more set of a finished exercise when asked (1.5.4)', () => {
    expect(nextStep(slots, done(1, 1), [], 1, true)).toEqual({ kind: 'next_set', slotId: 1, setNumber: 3 });
    expect(nextStep(slots, done(1, 1, 1), [], 1, true)).toEqual({ kind: 'next_set', slotId: 1, setNumber: 4 });
    // Even with everything done, or skipped: it was asked for.
    expect(nextStep(slots, done(1, 1, 2, 3, 3), [], 3, true)).toEqual({ kind: 'next_set', slotId: 3, setNumber: 3 });
    expect(nextStep(slots, done(1, 1), [1], 1, true)).toEqual({ kind: 'next_set', slotId: 1, setNumber: 3 });
    // A pending exercise just goes on; without the flag nothing changes.
    expect(nextStep(slots, done(1), [], 1, true)).toEqual({ kind: 'next_set', slotId: 1, setNumber: 2 });
    expect(nextStep(slots, done(1, 1), [], 1, false)).toEqual({ kind: 'next_exercise', slotId: 2 });
    // An exercise that is not in the workout: the flag means nothing.
    expect(nextStep(slots, done(1, 1, 2, 3, 3), [], 9, true)).toEqual({ kind: 'finished' });
  });

  it('does not count warm-up sets', () => {
    const warmups = [{ slotId: 1, isWarmup: true }, { slotId: 1, isWarmup: true }];
    expect(setsDone(1, [...warmups, ...done(1)])).toBe(1);
    expect(nextStep(slots, [...warmups, ...done(1)], [], 1)).toEqual({ kind: 'next_set', slotId: 1, setNumber: 2 });
  });
});

describe('nextPendingSlot', () => {
  it('starts from the first exercise', () => {
    expect(nextPendingSlot(slots, [], [], null)).toBe(1);
  });

  it('returns null when nothing is pending', () => {
    expect(nextPendingSlot(slots, done(1, 1, 2), [3], null)).toBeNull();
  });
});

describe('slotToOpen', () => {
  it('opens the first set of the first exercise when starting', () => {
    expect(slotToOpen(slots, [], [], null, false)).toBe(1);
  });

  it('opens the exercise in progress, or else the first one pending', () => {
    expect(slotToOpen(slots, done(3), [], 3, false)).toBe(3);
    expect(slotToOpen(slots, done(1, 1), [], null, false)).toBe(2);
    expect(slotToOpen(slots, done(1, 1), [2], 1, false)).toBe(3);
  });

  it('leaves the rest and a finished workout as they are', () => {
    expect(slotToOpen(slots, done(1), [], 1, true)).toBeNull();
    expect(slotToOpen(slots, done(1, 1, 2, 3, 3), [], 3, false)).toBeNull();
  });

  it('does not count warm-ups as sets done', () => {
    expect(slotToOpen(slots, [{ slotId: 1, isWarmup: true }, ...done(2)], [], null, false)).toBe(1);
  });
});

describe('looseSlotIds', () => {
  const set = (slotId: number | null, isWarmup = false) => ({ slotId, isWarmup });
  it('lists the slots of the sets, then the one in course', () => {
    expect(loose([], null)).toEqual([]);
    expect(loose([], 7)).toEqual([7]);
    const sets = [set(3), set(5), set(3), set(null)];
    expect(loose(sets, null)).toEqual([3, 5]);
    expect(loose(sets, 9)).toEqual([3, 5, 9]);
    expect(loose(sets, 5)).toEqual([3, 5]);
    expect(loose([set(4, true)], null)).toEqual([4]);
  });

  it('works with nextStep like a routine of those slots', () => {
    const planned = (ids: number[]) => ids.map((slotId) => ({ slotId, sets: slotId === 1 ? 3 : 2 }));
    const a3 = [set(1), set(1), set(1)];
    expect(nextStep(planned(loose(a3, 2)), a3, [], 1)).toEqual({ kind: 'next_exercise', slotId: 2 });
    const back = [set(1), set(2), set(2)];
    expect(nextStep(planned(loose(back, null)), back, [], 2)).toEqual({ kind: 'next_exercise', slotId: 1 });
    const all = [...a3, set(2), set(2)];
    expect(nextStep(planned(loose(all, null)), all, [], 2)).toEqual({ kind: 'finished' });
  });
});

describe('«Hacer otra cosa» (1.6.0)', () => {
  it('reads the weights only for today, and nothing from anything else', () => {
    expect(parseWeightToday('{"12":30,"7":null}')).toEqual({ 12: 30, 7: null });
    for (const bad of [null, undefined, '', '[]', 'nope', '{"x":3}', '{"4":-1}', '{"4":"9"}']) expect(parseWeightToday(bad)).toEqual({});
  });

  it('puts the weight of today in place and keeps that of the slot', () => {
    const slots = [
      { id: 1, weightKg: 40 },
      { id: 2, weightKg: null },
    ];
    expect(withWeightToday(slots, { 1: 35, 2: 10 })).toEqual([
      { id: 1, weightKg: 35, todayOnly: true, routineWeightKg: 40 },
      { id: 2, weightKg: 10, todayOnly: true, routineWeightKg: null },
    ]);
    expect(withWeightToday(slots, {})).toEqual(slots);
  });

  it('adds after the routine the exercises of today with sets, and the one in course', () => {
    const sets = [{ slotId: 9 }, { slotId: 1 }, { slotId: 9 }, { slotId: null }];
    expect(extraSlotIds([1, 2, 3], sets, 5)).toEqual([9, 5]);
    expect(extraSlotIds([1, 2, 3], sets, 2)).toEqual([9]);
    expect(extraSlotIds([1, 2, 3], [], null)).toEqual([]);
  });
});

describe('unfinishedText (1.8.2)', () => {
  const plan = [
    { slotId: 1, sets: 3, name: 'Flexiones' },
    { slotId: 2, sets: 2, name: 'Curl' },
  ];

  it('says nothing when everything is done', () => {
    expect(unfinishedText(plan, done(1, 1, 1, 2, 2))).toBeNull();
    expect(unfinishedText([], [])).toBeNull();
  });

  it('counts the sets of the only exercise left half done', () => {
    expect(unfinishedText([plan[0]], done(1, 1))).toBe('Te queda 1 serie de «Flexiones».');
    expect(unfinishedText([plan[0]], done(1))).toBe('Te quedan 2 series de «Flexiones».');
    expect(unfinishedText(plan, done(1, 2, 2))).toBe('Te quedan 2 series de «Flexiones».');
  });

  it('counts exercises otherwise, and warm-ups are not sets done', () => {
    expect(unfinishedText(plan, done(1, 1, 1))).toBe('Te queda 1 ejercicio sin hacer.');
    expect(unfinishedText(plan, [])).toBe('Te quedan 2 ejercicios sin hacer.');
    expect(unfinishedText(plan, done(1, 2))).toBe('Te quedan 2 ejercicios sin terminar.');
    expect(unfinishedText([plan[1]], [{ slotId: 2, isWarmup: true }])).toBe('Te queda 1 ejercicio sin hacer.');
  });
});
