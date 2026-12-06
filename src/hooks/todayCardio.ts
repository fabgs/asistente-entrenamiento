import { useEffect, useRef } from 'react';

let pickedId: number | null = null;

/**
 * The cardio catalog opened from «Hacer otro cardio» (1.8.0) leaves here the activity picked and
 * goes back: Hoy does it once it is on view again with that activity loaded.
 */
export function doCardioInToday(activityId: number): void {
  pickedId = activityId;
}

/** Calls `onPick` once with the activity picked in the catalog, when `activities` (reloaded on coming back) has it. */
export function usePickedCardio<A extends { id: number }>(activities: readonly A[], onPick: (activity: A) => void): void {
  const pick = useRef(onPick);
  useEffect(() => {
    pick.current = onPick;
  });
  useEffect(() => {
    const activity = activities.find((a) => a.id === pickedId);
    if (!activity) return;
    pickedId = null;
    pick.current(activity);
  }, [activities]);
}
