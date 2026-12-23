import { widgetCardioIcon, widgetSnapshot, type WidgetCardio, type WidgetRoutine } from '../todayWidget';

const colors = { background: '#171B22', text: '#F2F4F7', muted: '#9AA4B2', accent: '#4ADE80' };

const routines: WidgetRoutine[] = [
  { id: 1, name: 'Torso A', weekdays: [1, 4], exerciseCount: 6 },
  { id: 2, name: 'Pierna', weekdays: [2], exerciseCount: 1 },
  { id: 3, name: 'Vacía', weekdays: [1], exerciseCount: 0 },
];

const cardio: WidgetCardio[] = [
  { id: 7, name: 'Caminar', weekday: 1, target: ' 5 km ', tracking: 'gps' },
  { id: 8, name: 'Bici estática', weekday: 2, target: null, tracking: 'timer' },
  { id: 9, name: 'Sprints', weekday: null, target: '6 × 60 m', tracking: 'sprint' },
];

const snapshot = (over: Partial<Parameters<typeof widgetSnapshot>[0]> = {}) =>
  widgetSnapshot({ routines, cardio, date: '2026-12-07', doneRoutineIds: [], doneCardioIds: [], postponements: [], colors, ...over });

describe('widgetSnapshot', () => {
  it('has the seven days, Monday first, each with its routines and then its cardio', () => {
    const { days } = snapshot();
    expect(days).toHaveLength(7);
    expect(days[0]).toEqual([
      { key: 'r1', icon: 'dumbbell', name: 'Torso A', detail: '6 ejercicios' },
      { key: 'r3', icon: 'dumbbell', name: 'Vacía', detail: null },
      { key: 'c7', icon: 'walk', name: 'Caminar', detail: '5 km' },
    ]);
    expect(days[1]).toEqual([
      { key: 'r2', icon: 'dumbbell', name: 'Pierna', detail: '1 ejercicio' },
      { key: 'c8', icon: 'bike', name: 'Bici estática', detail: null },
    ]);
    expect(days[3].map((i) => i.key)).toEqual(['r1']);
    expect(days[6]).toEqual([]);
  });

  it('leaves out the cardio of no day', () => {
    expect(snapshot().days.flat().some((i) => i.key === 'c9')).toBe(false);
  });

  it('says what is done, and of which date', () => {
    const s = snapshot({ doneRoutineIds: [1, 1], doneCardioIds: [7] });
    expect(s.doneDate).toBe('2026-12-07');
    expect(s.done).toEqual(['r1', 'c7']);
    expect(snapshot().done).toEqual([]);
  });

  it('carries its texts and colours', () => {
    const s = snapshot();
    expect(s.restText).toBe('Hoy no toca nada');
    expect(s.moreText).toContain('{n}');
    expect(s.colors).toEqual(colors);
  });

  it('is plain data', () => {
    expect(JSON.parse(JSON.stringify(snapshot()))).toEqual(snapshot());
  });
});

describe('widgetCardioIcon', () => {
  it('is the sport of the name, or how it is recorded', () => {
    expect(widgetCardioIcon('Correr suave', 'gps')).toBe('run');
    expect(widgetCardioIcon('Senderismo', 'gps')).toBe('hike');
    expect(widgetCardioIcon('Elíptica', 'timer')).toBe('timer');
    expect(widgetCardioIcon('Estiramientos', 'check')).toBe('stretch');
    expect(widgetCardioIcon('Pádel', 'check')).toBe('racket');
    expect(widgetCardioIcon('Mi deporte', 'check')).toBe('check');
    expect(widgetCardioIcon('Paseo', 'check')).toBe('walk');
  });

  it('keeps the icon of the sprints', () => {
    expect(widgetCardioIcon('Sprints en la pista de correr', 'sprint')).toBe('sprint');
  });
});
