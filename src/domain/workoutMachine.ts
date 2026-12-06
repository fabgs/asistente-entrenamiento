export interface PlannedSlot {
  slotId: number;
  sets: number;
}

export interface DoneSet {
  slotId: number | null;
  /** Warm-ups never count as done sets. */
  isWarmup?: boolean;
}

export type NextStep =
  | { kind: 'next_set'; slotId: number; setNumber: number }
  | { kind: 'next_exercise'; slotId: number }
  | { kind: 'finished' };

export function setsDone(slotId: number, sets: DoneSet[]): number {
  return sets.filter((s) => s.slotId === slotId && !s.isWarmup).length;
}

export function isSlotComplete(slot: PlannedSlot, sets: DoneSet[]): boolean {
  return setsDone(slot.slotId, sets) >= slot.sets;
}

/**
 * First incomplete, non-skipped slot after `afterSlotId` in routine order,
 * wrapping around so earlier slots that were left behind are offered too.
 */
export function nextPendingSlot(
  slots: PlannedSlot[],
  sets: DoneSet[],
  skipped: number[],
  afterSlotId: number | null,
): number | null {
  const start = afterSlotId === null ? 0 : slots.findIndex((s) => s.slotId === afterSlotId) + 1;
  for (let i = 0; i < slots.length; i++) {
    const slot = slots[(start + i) % slots.length];
    if (slot.slotId === afterSlotId || skipped.includes(slot.slotId)) continue;
    if (!isSlotComplete(slot, sets)) return slot.slotId;
  }
  return null;
}

/**
 * What comes after finishing a set of `currentSlotId`. With `extra` (1.5.4: «Una serie más», or a
 * finished exercise chosen in the list during the rest) it is one more set of it, done or not.
 */
export function nextStep(
  slots: PlannedSlot[],
  sets: DoneSet[],
  skipped: number[],
  currentSlotId: number,
  extra = false,
): NextStep {
  const current = slots.find((s) => s.slotId === currentSlotId);
  if (current && (extra || !isSlotComplete(current, sets))) {
    return { kind: 'next_set', slotId: currentSlotId, setNumber: setsDone(currentSlotId, sets) + 1 };
  }
  const next = nextPendingSlot(slots, sets, skipped, currentSlotId);
  return next === null ? { kind: 'finished' } : { kind: 'next_exercise', slotId: next };
}

/**
 * What is left when «Terminar» is asked before the end, or null with nothing left. With a single
 * exercise half done it counts its sets: «Te queda 1 ejercicio sin hacer» after two sets of three
 * of a loose exercise read as if nothing had been done (1.8.2).
 */
export function unfinishedText(slots: (PlannedSlot & { name: string })[], sets: DoneSet[]): string | null {
  const pending = slots.filter((s) => !isSlotComplete(s, sets));
  if (pending.length === 0) return null;
  const started = pending.filter((s) => setsDone(s.slotId, sets) > 0);
  if (pending.length === 1 && started.length === 1) {
    const left = pending[0].sets - setsDone(pending[0].slotId, sets);
    return `Te ${left === 1 ? 'queda 1 serie' : `quedan ${left} series`} de «${pending[0].name}».`;
  }
  const what = started.length > 0 ? 'sin terminar' : 'sin hacer';
  return `Te ${pending.length === 1 ? 'queda 1 ejercicio' : `quedan ${pending.length} ejercicios`} ${what}.`;
}

/**
 * What «Empezar rutina» and «Continuar entreno» open: the set of the exercise in progress or else of
 * the first pending one (SET_INPUT). null leaves the workout as it is: resting, or nothing left to do.
 */
export function slotToOpen(
  slots: PlannedSlot[],
  sets: DoneSet[],
  skipped: number[],
  current: number | null,
  resting: boolean,
): number | null {
  if (resting) return null;
  const inProgress = slots.find((s) => s.slotId === current);
  if (inProgress && !isSlotComplete(inProgress, sets)) return inProgress.slotId;
  return nextPendingSlot(slots, sets, skipped, null);
}

/** A weight only for one workout (1.6.0): slot id → kg, null being without added load. */
export type WeightToday = Record<number, number | null>;

/** What `workout_session.weight_today` holds; anything unreadable is nothing. */
export function parseWeightToday(json: string | null | undefined): WeightToday {
  if (!json) return {};
  try {
    const value: unknown = JSON.parse(json);
    if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
    const today: WeightToday = {};
    for (const [key, kg] of Object.entries(value)) {
      const id = Number(key);
      if (Number.isInteger(id) && (kg === null || (typeof kg === 'number' && kg >= 0))) today[id] = kg;
    }
    return today;
  } catch {
    return {};
  }
}

/**
 * The slots of a workout with today's weights in place: what it shows, logs, says in the notification
 * and proposes for warm-ups. Each keeps its own weight in `routineWeightKg`.
 */
export function withWeightToday<T extends { id: number; weightKg: number | null }>(
  slots: readonly T[],
  today: WeightToday,
): (T & { todayOnly?: boolean; routineWeightKg?: number | null })[] {
  return slots.map((s) => (s.id in today ? { ...s, weightKg: today[s.id], todayOnly: true, routineWeightKg: s.weightKg } : s));
}

/**
 * The exercises added only for today to a routine workout (1.6.0): as in a loose one, the slots of
 * its sets and the one in course, without those of the routine. One left without sets is gone.
 */
export function extraSlotIds(routineSlotIds: readonly number[], sets: DoneSet[], current: number | null): number[] {
  return looseSlotIds(sets, current).filter((id) => !routineSlotIds.includes(id));
}

/**
 * The exercises of a loose session (no routine), in order: the slots of its sets (warm-ups
 * included) by their first set, then the one being done if it has no sets yet. A slot left without
 * sets is no longer part of it: that is how «not adding it» works.
 */
export function looseSlotIds(sets: DoneSet[], current: number | null): number[] {
  const ids: number[] = [];
  for (const s of sets) if (s.slotId !== null && !ids.includes(s.slotId)) ids.push(s.slotId);
  if (current !== null && !ids.includes(current)) ids.push(current);
  return ids;
}
