import { useEffect, useRef } from 'react';

let pickedId: number | null = null;
let pickedDone: AlreadyDone | null = null;

/** «Ya lo he hecho» (1.8.1): ticked without recording it, with what was done if it was said («30 min»). */
export interface AlreadyDone {
  value: string | null;
}

/**
 * The cardio catalog opened from «Hacer otro cardio» (1.8.0) leaves here the activity picked and
 * goes back: Hoy does it once it is on view again with that activity loaded, or ticks it (`done`).
 */
export function doCardioInToday(activityId: number, done: AlreadyDone | null = null): void {
  pickedId = activityId;
  pickedDone = done;
}

/**
 * The activity picked, once: out of the hook on purpose. Inside it, the React Compiler took the
 * module variable for a constant and turned «keep `pickedDone`, clear it, pass what was kept» into
 * «clear it, pass `pickedDone`»: «Ya lo he hecho» reached Hoy as null and started the activity.
 */
function takePicked<A extends { id: number }>(activities: readonly A[]): { activity: A; done: AlreadyDone | null } | null {
  const activity = activities.find((a) => a.id === pickedId);
  if (!activity) return null;
  const taken = { activity, done: pickedDone };
  pickedId = null;
  pickedDone = null;
  return taken;
}

/** Calls `onPick` once with the activity picked in the catalog, when `activities` (reloaded on coming back) has it. */
export function usePickedCardio<A extends { id: number }>(
  activities: readonly A[],
  onPick: (activity: A, done: AlreadyDone | null) => void,
): void {
  const pick = useRef(onPick);
  useEffect(() => {
    pick.current = onPick;
  });
  useEffect(() => {
    const taken = takePicked(activities);
    if (taken) pick.current(taken.activity, taken.done);
  }, [activities]);
}
