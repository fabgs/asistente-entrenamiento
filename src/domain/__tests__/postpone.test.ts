import {
  addDays,
  comesFromLabel,
  comingDayLabel,
  DAILY_REMINDER_IDS,
  dailyReminders,
  originOf,
  postponeDays,
  postponedLabel,
  routinesOn,
  type Postponement,
} from '../postpone';
import type { IsoWeekday } from '../types';
import { widgetSnapshot } from '../todayWidget';

// 2026-12-21 is a Monday.
const [MON, TUE, WED, THU, FRI, SAT, SUN] = Array.from({ length: 7 }, (_, i) => `2026-12-${21 + i}`);

const routine = (id: number, name: string, weekdays: IsoWeekday[]) => ({ id, name, weekdays, exerciseCount: 5 });
const TORSO = routine(1, 'Torso', [1]);
const PIERNA = routine(2, 'Pierna', [2]);
const BRAZOS = routine(3, 'Brazos', [1, 4]);
const ALL = [TORSO, PIERNA, BRAZOS];
const cardio = [{ name: 'Caminar', target: '5 km', weekday: 3 as IsoWeekday }, { name: 'Pádel', target: null, weekday: null }];

const move = (routineId: number, from: string, to: string): Postponement => ({ routineId, from, to });
const names = (postponements: Postponement[], date: string) => {
  const { due, postponed } = routinesOn(ALL, postponements, date);
  return { due: due.map((d) => [d.routine.name, d.from]), postponed: postponed.map((p) => [p.routine.name, p.to]) };
};

describe('addDays', () => {
  it('crosses months, years and the change of hour', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2027-03-27', 2)).toBe('2027-03-29');
    expect(addDays('2027-01-01', -14)).toBe('2026-12-18');
  });
});

describe('routinesOn', () => {
  it('without anything put off, the routines of the weekday', () => {
    expect(names([], MON)).toEqual({ due: [['Torso', null], ['Brazos', null]], postponed: [] });
    expect(names([], WED)).toEqual({ due: [], postponed: [] });
  });

  it('moves one of the two of a day to a free one, and only that week', () => {
    const moved = [move(1, MON, WED)];
    expect(names(moved, MON)).toEqual({ due: [['Brazos', null]], postponed: [['Torso', WED]] });
    expect(names(moved, WED)).toEqual({ due: [['Torso', MON]], postponed: [] });
    expect(names(moved, THU)).toEqual({ due: [['Brazos', null]], postponed: [] });
    expect(names(moved, addDays(MON, 7)).due).toEqual([['Torso', null], ['Brazos', null]]);
    expect(names(moved, addDays(WED, 7)).due).toEqual([]);
  });

  it('puts both on a day that already had one', () => {
    expect(names([move(1, MON, TUE)], TUE).due).toEqual([['Torso', MON], ['Pierna', null]]);
  });

  it('put off again, says the day it was first meant for', () => {
    const chain = [move(1, MON, WED), move(1, WED, SAT)];
    expect(names(chain, WED)).toEqual({ due: [], postponed: [['Torso', SAT]] });
    expect(names(chain, SAT).due).toEqual([['Torso', MON]]);
    expect(originOf(chain, 1, SAT)).toBe(MON);
    expect(originOf(chain, 2, SAT)).toBe(SAT);
  });

  it('not done on its new day, it is not dragged along', () => {
    expect(names([move(1, MON, WED)], FRI).due).toEqual([]);
  });

  it('on a day that has become its own, it is there once and as its own', () => {
    expect(routinesOn([routine(1, 'Torso', [1, 3])], [move(1, MON, WED)], WED).due).toMatchObject([{ from: null }]);
  });
});

describe('postponeDays', () => {
  const days = (r: typeof TORSO, date: string, postponements: Postponement[] = []) =>
    postponeDays(r, date, { routines: ALL, cardio, postponements });

  it('offers the six days after with what each has, and points out the first without a routine', () => {
    expect(days(TORSO, MON)).toEqual([
      { date: TUE, plan: ['Pierna'], suggested: false },
      { date: WED, plan: ['Caminar'], suggested: true },
      { date: THU, plan: ['Brazos'], suggested: false },
      { date: FRI, plan: [], suggested: false },
      { date: SAT, plan: [], suggested: false },
      { date: SUN, plan: [], suggested: false },
    ]);
  });

  it('stops before the day the routine is due again', () => {
    expect(days(BRAZOS, MON).map((d) => d.date)).toEqual([TUE, WED]);
    expect(days(BRAZOS, THU).map((d) => d.date)).toEqual([FRI, SAT, SUN]);
  });

  it('put off to another day, it can go on until its own', () => {
    expect(days(TORSO, SAT, [move(1, MON, SAT)]).map((d) => d.date)).toEqual([SUN]);
    expect(days(TORSO, SUN, [move(1, MON, SUN)])).toEqual([]);
  });

  it('counts what others were put off to that day', () => {
    const [, wednesday, , friday] = days(TORSO, MON, [move(3, MON, WED)]);
    expect(wednesday).toEqual({ date: WED, plan: ['Brazos', 'Caminar'], suggested: false });
    expect(friday.suggested).toBe(true);
  });

  it('has none for a routine of every day', () => {
    expect(days(routine(9, 'Movilidad', [1, 2, 3, 4, 5, 6, 7]), MON)).toEqual([]);
  });

  it('goes over the end of the year', () => {
    expect(days(routine(9, 'Core', [4]), '2026-12-31').map((d) => d.date).slice(0, 2)).toEqual(['2027-01-01', '2027-01-02']);
  });
});

it('says the days', () => {
  expect(comingDayLabel(TUE, MON)).toBe('Mañana');
  expect(comingDayLabel(FRI, MON)).toBe('Viernes');
  expect(postponedLabel(TUE, MON)).toBe('Aplazada a mañana');
  expect(postponedLabel(FRI, MON)).toBe('Aplazada al viernes');
  expect(comesFromLabel(MON)).toBe('Del lunes');
});

describe('dailyReminders', () => {
  const reminders = (postponements: Postponement[], now: Date) =>
    dailyReminders({ routines: ALL, cardio, postponements, hour: 7, minute: 30, now });
  const monday = (h: number) => new Date(2026, 11, 21, h, 0);

  it('without anything put off, the seven weekly ones', () => {
    const all = reminders([], monday(9));
    expect(all.map((r) => [r.id, r.when])).toEqual([1, 2, 3, 4, 5, 6, 7].map((weekday) => [`daily-${weekday}`, { weekday }]));
    expect(all[0].title).toBe('Lunes · Torso + Brazos');
    expect(all[2]).toMatchObject({ title: 'Miércoles · Caminar', body: 'Caminar 5 km' });
  });

  it('the day it goes to says so once, with the usual one for the weeks after', () => {
    const all = reminders([move(1, MON, WED)], monday(9));
    const wednesday = all.filter((r) => r.id.startsWith('daily-3'));
    expect(wednesday.map((r) => [r.id, r.title, r.when])).toEqual([
      ['daily-3', 'Miércoles · Torso', { date: new Date(2026, 11, 23, 7, 30) }],
      ['daily-3-1', 'Miércoles · Caminar', { date: new Date(2026, 11, 30, 7, 30) }],
      ['daily-3-2', 'Miércoles · Caminar', { date: new Date(2027, 0, 6, 7, 30) }],
      ['daily-3-3', 'Miércoles · Caminar', { date: new Date(2027, 0, 13, 7, 30) }],
    ]);
    // Today's has already sounded: the next Monday is the usual one.
    expect(all.filter((r) => r.id.startsWith('daily-1'))).toMatchObject([{ when: { weekday: 1 }, title: 'Lunes · Torso + Brazos' }]);
    expect(all).toHaveLength(10);
  });

  it('put off before the time of the reminder, today changes too', () => {
    const [today] = reminders([move(1, MON, WED)], monday(6));
    expect(today).toMatchObject({ title: 'Lunes · Brazos', when: { date: new Date(2026, 11, 21, 7, 30) } });
  });

  it('is weekly again once the day has gone by', () => {
    const all = reminders([move(1, MON, WED)], new Date(2026, 11, 23, 8, 0));
    expect(all).toHaveLength(7);
    expect(all.every((r) => 'weekday' in r.when)).toBe(true);
  });

  it('can cancel every one it gives', () => {
    expect(DAILY_REMINDER_IDS).toHaveLength(28);
    const all = reminders([move(1, MON, WED), move(3, MON, TUE)], monday(6));
    expect(new Set(all.map((r) => r.id)).size).toBe(all.length);
    expect(all.every((r) => DAILY_REMINDER_IDS.includes(r.id))).toBe(true);
  });
});

it('the widget has each day as its next date has it', () => {
  const { days } = widgetSnapshot({
    routines: ALL,
    cardio: [],
    postponements: [move(1, MON, SAT)],
    date: MON,
    doneRoutineIds: [],
    doneCardioIds: [],
    colors: { background: '', text: '', muted: '', accent: '' },
  });
  expect(days.map((d) => d.map((i) => i.name))).toEqual([['Brazos'], ['Pierna'], [], ['Brazos'], [], ['Torso'], []]);
});
