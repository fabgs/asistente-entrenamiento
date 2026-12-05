import { isoWeekdayOf, localDateString } from './schedule';

/**
 * The month of Historial as a calendar (1.6.4, PLAN.md §6.6). Months are 'YYYY-MM' and days local
 * dates 'YYYY-MM-DD', so both compare as text.
 */
export const monthOf = (date: string): string => date.slice(0, 7);

/** The month `delta` months after (or before) `month`. */
export function shiftMonth(month: string, delta: number): string {
  const [year, index] = month.split('-').map(Number);
  return localDateString(new Date(year, index - 1 + delta, 1)).slice(0, 7);
}

/** The weeks of a month, Monday first: each of seven days, null where the week belongs to another month. */
export function monthGrid(month: string): (string | null)[][] {
  const [year, index] = month.split('-').map(Number);
  const days = new Date(year, index, 0).getDate();
  const cells: (string | null)[] = Array.from({ length: isoWeekdayOf(new Date(year, index - 1, 1)) - 1 }, () => null);
  for (let day = 1; day <= days; day++) cells.push(`${month}-${String(day).padStart(2, '0')}`);
  while (cells.length % 7 !== 0) cells.push(null);
  const weeks: (string | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

/**
 * How far the calendar goes: from the month of the first thing recorded to the month of today. With
 * nothing recorded (or only something dated in the future), just this month.
 */
export function monthRange(dates: Iterable<string>, today: string): { first: string; last: string } {
  const last = monthOf(today);
  let first = last;
  for (const date of dates) {
    const month = monthOf(date);
    if (month < first) first = month;
  }
  return { first, last };
}

/**
 * The day the calendar opens a month on: today in its own month; in another, its last day with
 * something recorded, or none.
 */
export function dayToOpen(month: string, today: string, recorded: Iterable<string>): string | null {
  if (monthOf(today) === month) return today;
  let last: string | null = null;
  for (const date of recorded) {
    if (monthOf(date) === month && (last === null || date > last)) last = date;
  }
  return last;
}
