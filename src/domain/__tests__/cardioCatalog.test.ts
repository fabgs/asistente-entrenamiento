import {
  activityOfPreset,
  CARDIO_CATALOG,
  parseHiddenPresets,
  presetFields,
  presetTrackingLabel,
  formatDoneMinutes,
  searchCardioCatalog,
  setPresetHidden,
} from '../cardioCatalog';
import { DEFAULT_PLANS, planSeconds } from '../cardioPlan';
import { cardioSport } from '../cardioSport';
import { normalizeForSearch } from '../format';
import { DEFAULT_SPRINT_PLAN } from '../sprint';

const preset = (name: string) => CARDIO_CATALOG.find((p) => p.name === name)!;

describe('cardio catalog', () => {
  it('has the usual activities, none twice, and a plan only for those of the timer', () => {
    expect(CARDIO_CATALOG.length).toBeGreaterThanOrEqual(30);
    const names = CARDIO_CATALOG.map((p) => normalizeForSearch(p.name));
    expect(new Set(names).size).toBe(names.length);
    for (const p of CARDIO_CATALOG) {
      expect(p.name.trim()).toBe(p.name);
      expect(p.plan !== undefined).toBe(p.tracking === 'timer');
    }
    expect(CARDIO_CATALOG.filter((p) => p.tracking === 'sprint')).toHaveLength(1);
  });

  it('records each one as it is done: the route outdoors, phases on a machine, a tick for the rest', () => {
    expect(['Caminar', 'Correr', 'Senderismo', 'Bici'].map((n) => preset(n).tracking)).toEqual(['gps', 'gps', 'gps', 'gps']);
    expect(preset('Bici estática')).toMatchObject({ tracking: 'timer', plan: 'liss' });
    expect(preset('Comba')).toMatchObject({ tracking: 'timer', plan: 'hiit' });
    expect(preset('Nadar').tracking).toBe('check');
    expect(preset('Sprints').tracking).toBe('sprint');
    // The icon comes from the name, as for any activity: a treadmill run is a run, a static bike a bike.
    expect(['Correr en cinta', 'Bici estática', 'Remo en máquina', 'Nadar', 'Senderismo', 'Caminar en cinta'].map(cardioSport)).toEqual([
      'run',
      'bike',
      'row',
      'swim',
      'hike',
      'walk',
    ]);
  });

  it('says how each one is recorded', () => {
    expect(presetTrackingLabel(preset('Correr'))).toBe('GPS');
    expect(presetTrackingLabel(preset('Spinning'))).toBe('Fases · MISS');
    expect(presetTrackingLabel(preset('Sprints'))).toBe('Sprints');
    expect(presetTrackingLabel(preset('Yoga'))).toBe('Marcar');
  });

  it('searches by name or by the way of recording, without accents', () => {
    expect(searchCardioCatalog('')).toHaveLength(CARDIO_CATALOG.length);
    expect(searchCardioCatalog('  eliptica ').map((p) => p.name)).toEqual(['Elíptica']);
    expect(searchCardioCatalog('bici').map((p) => p.name)).toEqual(['Bici', 'Bici de montaña', 'Bici estática', 'Bici reclinada']);
    expect(searchCardioCatalog('hiit').every((p) => p.plan === 'hiit')).toBe(true);
    expect(searchCardioCatalog('gps').every((p) => p.tracking === 'gps')).toBe(true);
    expect(searchCardioCatalog('petanca')).toEqual([]);
  });

  it('says how long a cardio ticked by hand was', () => {
    expect(formatDoneMinutes(30)).toBe('30 min');
    expect(formatDoneMinutes(60)).toBe('1 h');
    expect(formatDoneMinutes(95)).toBe('1 h 35 min');
    expect(formatDoneMinutes(0)).toBe('0 min');
  });

  it('is saved with the default plan of its kind and nothing else filled in', () => {
    expect(presetFields(preset('Correr'))).toEqual({ name: 'Correr', target: null, intensity: null, notes: null, tracking: 'gps', plan: null, sprint: null });
    const hiit = presetFields(preset('Comba'));
    expect(hiit.plan).toEqual(DEFAULT_PLANS.hiit);
    expect(planSeconds(hiit.plan!)).toBeGreaterThan(0);
    expect(presetFields(preset('Sprints')).sprint).toEqual(DEFAULT_SPRINT_PLAN);
    expect(presetFields(preset('Yoga'))).toMatchObject({ tracking: 'check', plan: null, sprint: null });
  });

  it('leaves out the archived ones, which are listed apart', () => {
    const hidden = ['Surf', 'Bici'];
    expect(searchCardioCatalog('', hidden)).toHaveLength(CARDIO_CATALOG.length - 2);
    expect(searchCardioCatalog('bici', hidden).map((p) => p.name)).toEqual(['Bici de montaña', 'Bici estática', 'Bici reclinada']);
    // In the order of the catalog, whatever the order they were archived in.
    expect(searchCardioCatalog('', hidden, true).map((p) => p.name)).toEqual(['Bici', 'Surf']);
    expect(searchCardioCatalog('sur', hidden, true).map((p) => p.name)).toEqual(['Surf']);
    expect(searchCardioCatalog('', [], true)).toEqual([]);
  });

  it('archives and brings back by name, and reads what is stored without trusting it', () => {
    expect(setPresetHidden([], 'Surf', true)).toEqual(['Surf']);
    expect(setPresetHidden(['Surf'], 'Bici', true)).toEqual(['Bici', 'Surf']);
    expect(setPresetHidden(['Bici', 'Surf'], 'Surf', true)).toEqual(['Bici', 'Surf']);
    expect(setPresetHidden(['Bici', 'Surf'], 'Bici', false)).toEqual(['Surf']);
    expect(setPresetHidden([], 'Petanca', true)).toEqual([]);

    expect(parseHiddenPresets('["Surf","Surf","Petanca",3,"Bici"]')).toEqual(['Bici', 'Surf']);
    expect(parseHiddenPresets('[]')).toEqual([]);
    expect(parseHiddenPresets('{"Surf":true}')).toEqual([]);
    expect(parseHiddenPresets('no es json')).toEqual([]);
    expect(parseHiddenPresets(null)).toEqual([]);
  });

  it('finds the activity of the user a preset stands for: the one of no day, else the oldest', () => {
    const act = (id: number, weekday: number | null, name: string, tracking: 'check' | 'gps' | 'timer' | 'sprint' = 'gps') => ({ id, weekday, name, tracking });
    expect(activityOfPreset(preset('Caminar'), [])).toBeNull();
    expect(activityOfPreset(preset('Caminar'), [act(1, 1, 'Correr'), act(2, null, 'Caminar en cinta', 'timer')])).toBeNull();
    // Same name, another way of recording: not the same activity.
    expect(activityOfPreset(preset('Caminar'), [act(1, 1, 'Caminar', 'check')])).toBeNull();
    expect(activityOfPreset(preset('Caminar'), [act(5, 3, 'Caminar'), act(4, 1, ' caminar '), act(9, null, 'CAMINAR'), act(8, null, 'Caminar')])?.id).toBe(8);
    expect(activityOfPreset(preset('Caminar'), [act(5, 3, 'Caminar'), act(4, 1, 'Caminar')])?.id).toBe(4);
    expect(activityOfPreset(preset('Elíptica'), [act(2, 2, 'eliptica', 'timer')])?.id).toBe(2);
  });
});
