import type { Db } from '../db';
import { getMeta, setMeta } from '../maintenance';

/** One-time tips (a gesture that cannot be seen); once used they never show again, even after a reset. */
const HINTS = ['walk-metric', 'walk-chart', 'sprint-how', 'sprint-volume', 'heat-map', 'diet-amount', 'shopping-hold'] as const;
export type Hint = (typeof HINTS)[number];

export async function hintsSeen(db: Db): Promise<Set<Hint>> {
  const seen = new Set<Hint>();
  for (const hint of HINTS) {
    if (await getMeta(db, `hint:${hint}`)) seen.add(hint);
  }
  return seen;
}

export const markHintSeen = (db: Db, hint: Hint) => setMeta(db, `hint:${hint}`, '1');
