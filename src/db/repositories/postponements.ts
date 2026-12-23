import { addDays, originOf, type Postponement } from '@/domain/postpone';
import { isoWeekdayOf, parseLocalDate } from '@/domain/schedule';
import type { Db } from '../db';

/** The routines put off to another day (1.8.10), those of days gone by too until they are cleaned up. */
export async function listPostponements(db: Db): Promise<Postponement[]> {
  return db.getAllAsync<Postponement>(
    'SELECT routine_id AS routineId, from_date AS "from", to_date AS "to" FROM routine_postponement ORDER BY from_date, routine_id',
  );
}

/** Moves the routine of `from` to `to`, only that time. */
export async function postponeRoutine(db: Db, routineId: number, from: string, to: string): Promise<void> {
  // A chain never lasts a week, so what was put off two weeks ago is of no use.
  await db.runAsync('DELETE FROM routine_postponement WHERE from_date < ?', addDays(from, -14));
  await db.runAsync(
    'INSERT OR REPLACE INTO routine_postponement (routine_id, from_date, to_date) VALUES (?, ?, ?)',
    routineId,
    from,
    to,
  );
}

/** «Deshacer»: the routine is due again on `from`. */
export async function undoPostponement(db: Db, routineId: number, from: string): Promise<void> {
  await db.runAsync('DELETE FROM routine_postponement WHERE routine_id = ? AND from_date = ?', routineId, from);
}

/** Trained on `date`, before the day it was put off to: it is not due that day any more. */
export async function forgetPostponed(db: Db, routineId: number, date: string): Promise<void> {
  await db.runAsync(
    'DELETE FROM routine_postponement WHERE routine_id = ? AND from_date <= ? AND to_date > ?',
    routineId,
    date,
    date,
  );
}

/** After the days of a routine change: what was put off from a day it no longer has goes away. */
export async function dropOrphanPostponements(db: Db, routineId: number): Promise<void> {
  const days = await db.getAllAsync<{ weekday: number }>('SELECT weekday FROM routine_weekday WHERE routine_id = ?', routineId);
  const all = (await listPostponements(db)).filter((p) => p.routineId === routineId);
  for (const p of all) {
    const origin = isoWeekdayOf(parseLocalDate(originOf(all, routineId, p.from)));
    if (!days.some((d) => d.weekday === origin)) await undoPostponement(db, routineId, p.from);
  }
}
