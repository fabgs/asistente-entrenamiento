import { buildDailyMessage, ISO_WEEKDAYS, isoWeekdayOf, localDateString, parseLocalDate, WEEKDAY_NAMES } from './schedule';
import type { IsoWeekday } from './types';

/**
 * A routine moved, only that time, from a date to a later one (1.8.10, PLAN.md §6.3). Putting it off
 * again on the day it was moved to adds another: a chain, whose start is the day it was meant for.
 */
export interface Postponement {
  routineId: number;
  /** Local dates YYYY-MM-DD, `from` before `to`. */
  from: string;
  to: string;
}

interface PlannedRoutine {
  id: number;
  weekdays: readonly IsoWeekday[];
}

export function addDays(date: string, days: number): string {
  const result = parseLocalDate(date);
  result.setDate(result.getDate() + days);
  return localDateString(result);
}

const weekdayOf = (date: string): IsoWeekday => isoWeekdayOf(parseLocalDate(date));

/** The day a routine that was put off to `date` was meant for; `date` itself if none was. */
export function originOf(postponements: readonly Postponement[], routineId: number, date: string): string {
  const previous = postponements.find((p) => p.routineId === routineId && p.to === date && p.from < date);
  return previous ? originOf(postponements, routineId, previous.from) : date;
}

export interface DueRoutine<T> {
  routine: T;
  /** The date it comes from, if it is not one of its own days. */
  from: string | null;
}

/**
 * The routines of a date, in their order: those of its weekday and those put off to it, without
 * those put off from it, which go apart with the date they went to.
 */
export function routinesOn<T extends PlannedRoutine>(
  routines: readonly T[],
  postponements: readonly Postponement[],
  date: string,
): { due: DueRoutine<T>[]; postponed: { routine: T; to: string }[] } {
  const due: DueRoutine<T>[] = [];
  const postponed: { routine: T; to: string }[] = [];
  for (const routine of routines) {
    const own = routine.weekdays.includes(weekdayOf(date));
    const arrives = postponements.some((p) => p.routineId === routine.id && p.to === date);
    if (!own && !arrives) continue;
    const away = postponements.find((p) => p.routineId === routine.id && p.from === date);
    if (away) postponed.push({ routine, to: away.to });
    else due.push({ routine, from: own ? null : originOf(postponements, routine.id, date) });
  }
  return { due, postponed };
}

export interface PostponeDay {
  date: string;
  /** What that day already has: its routines and then its cardio. */
  plan: string[];
  /** The first day without a routine: the one to point out. */
  suggested: boolean;
}

/**
 * The days a routine of `date` can go to: from tomorrow to the day before it is due again, six at
 * most. Empty for a routine of every day.
 */
export function postponeDays(
  routine: PlannedRoutine,
  date: string,
  plan: {
    routines: readonly (PlannedRoutine & { name: string })[];
    cardio: readonly { name: string; weekday: IsoWeekday | null }[];
    postponements: readonly Postponement[];
  },
): PostponeDay[] {
  const days: PostponeDay[] = [];
  let suggested = false;
  for (let ahead = 1; ahead <= 6; ahead++) {
    const day = addDays(date, ahead);
    const { due } = routinesOn(plan.routines, plan.postponements, day);
    if (routine.weekdays.includes(weekdayOf(day)) || due.some((d) => d.routine.id === routine.id)) break;
    const free = due.length === 0;
    days.push({
      date: day,
      plan: [...due.map((d) => d.routine.name), ...plan.cardio.filter((c) => c.weekday === weekdayOf(day)).map((c) => c.name)],
      suggested: free && !suggested,
    });
    suggested ||= free;
  }
  return days;
}

/** «Mañana» or «Viernes», of one of the six days after `today`. */
export function comingDayLabel(date: string, today: string): string {
  return date === addDays(today, 1) ? 'Mañana' : WEEKDAY_NAMES[weekdayOf(date)];
}

/** «Aplazada a mañana», «Aplazada al viernes». */
export function postponedLabel(to: string, today: string): string {
  return to === addDays(today, 1) ? 'Aplazada a mañana' : `Aplazada al ${WEEKDAY_NAMES[weekdayOf(to)].toLowerCase()}`;
}

/** «Del lunes». */
export const comesFromLabel = (from: string): string => `Del ${WEEKDAY_NAMES[weekdayOf(from)].toLowerCase()}`;

/** A daily reminder to schedule: every week on its weekday, or once. */
export interface DailyReminder {
  id: string;
  title: string;
  body: string;
  when: { weekday: IsoWeekday } | { date: Date };
}

/** The weeks after a changed day that are scheduled one by one, in case the app is not opened. */
const WEEKS_AFTER = 3;

/** Every id `dailyReminders` can give: what to cancel before scheduling them again. */
export const DAILY_REMINDER_IDS: string[] = ISO_WEEKDAYS.flatMap((d) => [
  `daily-${d}`,
  ...Array.from({ length: WEEKS_AFTER }, (_, i) => `daily-${d}-${i + 1}`),
]);

/**
 * The reminders of the week (PLAN.md §7.2): one per weekday, repeated every week. A weekly one
 * cannot say something else only once, so a weekday whose next reminder is not the usual, because a
 * routine was put off, gets that one for its date and the usual for the three weeks after; the next
 * time they are scheduled (on opening the app, at the latest) it is weekly again.
 */
export function dailyReminders(input: {
  routines: readonly (PlannedRoutine & { name: string; exerciseCount: number })[];
  cardio: readonly { name: string; target: string | null; weekday: IsoWeekday | null }[];
  postponements: readonly Postponement[];
  hour: number;
  minute: number;
  now: Date;
}): DailyReminder[] {
  const { routines, cardio, postponements, hour, minute, now } = input;
  const at = (date: string) => {
    const result = parseLocalDate(date);
    result.setHours(hour, minute, 0, 0);
    return result;
  };
  const today = localDateString(now);
  const first = at(today) > now ? today : addDays(today, 1);
  return ISO_WEEKDAYS.flatMap((weekday): DailyReminder[] => {
    const message = (due: readonly { name: string; exerciseCount: number }[]) =>
      buildDailyMessage({ weekday, routines: [...due], cardio: cardio.filter((c) => c.weekday === weekday) });
    const usual = routines.filter((r) => r.weekdays.includes(weekday));
    const next = addDays(first, (weekday - weekdayOf(first) + 7) % 7);
    const due = routinesOn(routines, postponements, next).due.map((d) => d.routine);
    const id = `daily-${weekday}`;
    if (due.length === usual.length && due.every((r, i) => r.id === usual[i].id)) {
      return [{ id, ...message(usual), when: { weekday } }];
    }
    return [
      { id, ...message(due), when: { date: at(next) } },
      ...Array.from({ length: WEEKS_AFTER }, (_, i) => ({
        id: `${id}-${i + 1}`,
        ...message(usual),
        when: { date: at(addDays(next, 7 * (i + 1))) },
      })),
    ];
  });
}
