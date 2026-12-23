import type { CardioTracking } from './cardioPlan';
import { cardioSport, type CardioSport } from './cardioSport';
import { addDays, routinesOn, type Postponement } from './postpone';
import { ISO_WEEKDAYS, isoWeekdayOf, parseLocalDate } from './schedule';
import type { IsoWeekday } from './types';

/**
 * The «Hoy» widget of the home screen (1.7.0, PLAN.md §6.3): what the widget needs to draw any day
 * without the app running. The plan is weekly, so the whole week goes in it and the widget picks its
 * day (each has what its next date has: a routine may be put off, 1.8.10); what is done is of one date, and the widget forgets it when the day changes. Each icon has its
 * drawable in Android (`ICONS` of TodayWidget.kt) and its symbol in the iPhone (`todaySymbols`).
 */
export type WidgetIcon = 'dumbbell' | 'timer' | 'check' | 'sprint' | CardioSport;

export interface WidgetItem {
  /** «r3» for a routine, «c7» for a cardio activity: what `done` names. */
  key: string;
  icon: WidgetIcon;
  name: string;
  /** «6 ejercicios», or the target of the cardio («5 km»). */
  detail: string | null;
}

export interface WidgetColors {
  background: string;
  text: string;
  muted: string;
  accent: string;
}

export interface WidgetSnapshot {
  /** The items of each weekday, Monday first. */
  days: WidgetItem[][];
  /** The local date `done` is of. */
  doneDate: string;
  done: string[];
  /** What it says on a day with nothing planned. */
  restText: string;
  /** «+{n} más», when not everything fits. */
  moreText: string;
  colors: WidgetColors;
}

export interface WidgetRoutine {
  id: number;
  name: string;
  weekdays: IsoWeekday[];
  exerciseCount: number;
}

export interface WidgetCardio {
  id: number;
  name: string;
  weekday: IsoWeekday | null;
  target: string | null;
  tracking: CardioTracking;
}

const TRACKING_ICON: Record<CardioTracking, WidgetIcon> = { gps: 'walk', timer: 'timer', check: 'check', sprint: 'sprint' };

/** The same icon the app gives a cardio activity (`cardioIcon`). */
export function widgetCardioIcon(name: string, tracking: CardioTracking): WidgetIcon {
  if (tracking === 'sprint') return 'sprint';
  return cardioSport(name) ?? TRACKING_ICON[tracking];
}

const exercisesText = (count: number): string | null => (count === 0 ? null : count === 1 ? '1 ejercicio' : `${count} ejercicios`);

/** The routines of each day, in their order, and then its cardio, as Hoy lists them. */
export function widgetSnapshot(input: {
  routines: readonly WidgetRoutine[];
  cardio: readonly WidgetCardio[];
  postponements: readonly Postponement[];
  date: string;
  doneRoutineIds: readonly number[];
  doneCardioIds: readonly number[];
  colors: WidgetColors;
}): WidgetSnapshot {
  const { routines, cardio, postponements, date, doneRoutineIds, doneCardioIds, colors } = input;
  const today = isoWeekdayOf(parseLocalDate(date));
  const days = ISO_WEEKDAYS.map((weekday): WidgetItem[] => [
    ...routinesOn(routines, postponements, addDays(date, (weekday - today + 7) % 7))
      .due.map((d) => d.routine)
      .map((r): WidgetItem => ({ key: `r${r.id}`, icon: 'dumbbell', name: r.name, detail: exercisesText(r.exerciseCount) })),
    ...cardio
      .filter((c) => c.weekday === weekday)
      .map((c): WidgetItem => ({ key: `c${c.id}`, icon: widgetCardioIcon(c.name, c.tracking), name: c.name, detail: c.target?.trim() || null })),
  ]);
  return {
    days,
    doneDate: date,
    done: [...new Set([...doneRoutineIds.map((id) => `r${id}`), ...doneCardioIds.map((id) => `c${id}`)])],
    restText: 'Hoy no toca nada',
    moreText: '+{n} más',
    colors,
  };
}
