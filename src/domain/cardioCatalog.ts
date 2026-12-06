import { DEFAULT_PLANS, type CardioPlan, type CardioTracking, type PlanKind } from './cardioPlan';
import { normalizeForSearch } from './format';
import { parseSearch, searchRank, type SearchSynonyms } from './search';
import { DEFAULT_SPRINT_PLAN, type SprintPlan } from './sprint';

/**
 * The cardio catalog (1.8.0, PLAN.md §6.8): usual activities to pick from when adding one to a day or
 * to do one today, each with the way it is recorded already set. It is a list in the app, not a
 * table: what is picked becomes an activity of the user like one typed by hand, and can be changed in
 * its editor. Those the user never does can be archived: they leave the list and come back from
 * «Actividades archivadas», as the exercises do; only their names are stored (settings.cardio_hidden).
 */
export interface CardioPreset {
  name: string;
  tracking: CardioTracking;
  /** Of the timer ones: the kind of plan they start with (its default lengths). */
  plan?: PlanKind;
}

export const CARDIO_CATALOG: readonly CardioPreset[] = [
  // Outdoors, with the route.
  { name: 'Caminar', tracking: 'gps' },
  { name: 'Correr', tracking: 'gps' },
  { name: 'Senderismo', tracking: 'gps' },
  { name: 'Correr por montaña', tracking: 'gps' },
  { name: 'Marcha nórdica', tracking: 'gps' },
  { name: 'Bici', tracking: 'gps' },
  { name: 'Bici de montaña', tracking: 'gps' },
  { name: 'Patinar', tracking: 'gps' },
  { name: 'Sprints', tracking: 'sprint' },
  // Machines and intervals, with the countdown by phases.
  { name: 'Bici estática', tracking: 'timer', plan: 'liss' },
  { name: 'Bici reclinada', tracking: 'timer', plan: 'liss' },
  { name: 'Spinning', tracking: 'timer', plan: 'miss' },
  { name: 'Air bike', tracking: 'timer', plan: 'hiit' },
  { name: 'Elíptica', tracking: 'timer', plan: 'liss' },
  { name: 'Caminar en cinta', tracking: 'timer', plan: 'liss' },
  { name: 'Correr en cinta', tracking: 'timer', plan: 'miss' },
  { name: 'Remo en máquina', tracking: 'timer', plan: 'miss' },
  { name: 'Escaladora', tracking: 'timer', plan: 'liss' },
  { name: 'HIIT', tracking: 'timer', plan: 'hiit' },
  { name: 'Comba', tracking: 'timer', plan: 'hiit' },
  { name: 'Burpees', tracking: 'timer', plan: 'hiit' },
  { name: 'Saltos de tijera', tracking: 'timer', plan: 'hiit' },
  { name: 'Saco de boxeo', tracking: 'timer', plan: 'hiit' },
  { name: 'Boxeo de sombra', tracking: 'timer', plan: 'hiit' },
  // Only ticked as done.
  { name: 'Nadar', tracking: 'check' },
  { name: 'Fútbol', tracking: 'check' },
  { name: 'Baloncesto', tracking: 'check' },
  { name: 'Pádel', tracking: 'check' },
  { name: 'Tenis', tracking: 'check' },
  { name: 'Escalada', tracking: 'check' },
  { name: 'Artes marciales', tracking: 'check' },
  { name: 'Baile', tracking: 'check' },
  { name: 'Yoga', tracking: 'check' },
  { name: 'Pilates', tracking: 'check' },
  { name: 'Movilidad', tracking: 'check' },
  { name: 'Estiramientos', tracking: 'check' },
  { name: 'Esquí', tracking: 'check' },
  { name: 'Surf', tracking: 'check' },
  { name: 'Piragüismo', tracking: 'check' },
];

const PLAN_SHORT: Record<PlanKind, string> = { liss: 'LISS', miss: 'MISS', hiit: 'HIIT' };

/** How a preset is recorded, for its row: «GPS», «Fases · HIIT», «Sprints», «Marcar». */
export function presetTrackingLabel(preset: CardioPreset): string {
  if (preset.tracking === 'gps') return 'GPS';
  if (preset.tracking === 'sprint') return 'Sprints';
  if (preset.tracking === 'timer') return `Fases · ${PLAN_SHORT[preset.plan ?? 'liss']}`;
  return 'Marcar';
}

/**
 * Other names of the activities (1.8.1): «natación» found nothing, and the testers ended up adding
 * a second «Nadar» by hand. Keys as typed, without accents and in the singular.
 */
export const CARDIO_SYNONYMS: SearchSynonyms = new Map(
  Object.entries({
    natacion: 'nadar',
    nado: 'nadar',
    piscina: 'nadar',
    bicicleta: 'bici',
    ciclismo: 'bici',
    cycling: 'bici',
    mtb: 'bici montaña',
    btt: 'bici montaña',
    running: 'correr',
    footing: 'correr',
    jogging: 'correr',
    trotar: 'correr',
    carrera: 'correr',
    trail: 'correr montaña',
    andar: 'caminar',
    pasear: 'caminar',
    paseo: 'caminar',
    caminata: 'caminar',
    trekking: 'senderismo',
    hiking: 'senderismo',
    excursion: 'senderismo',
    'nordic walking': 'marcha nordica',
    patinaje: 'patinar',
    cuerda: 'comba',
    'jumping jack': 'saltos tijera',
    tapiz: 'cinta',
    stepper: 'escaladora',
    escalera: 'escaladora',
    'ciclo indoor': 'spinning',
    assault: 'air bike',
    tabata: 'hiit',
    crossfit: 'hiit',
    intervalo: 'hiit',
    paddle: 'padel',
    basket: 'baloncesto',
    basquet: 'baloncesto',
    karate: 'artes marciales',
    judo: 'artes marciales',
    taekwondo: 'artes marciales',
    mma: 'artes marciales',
    'jiu jitsu': 'artes marciales',
    zumba: 'baile',
    danza: 'baile',
    bailar: 'baile',
    stretching: 'estiramientos',
    estirar: 'estiramientos',
    ski: 'esqui',
    snowboard: 'esqui',
    kayak: 'piragüismo',
    canoa: 'piragüismo',
    piragua: 'piragüismo',
    boulder: 'escalada',
    rocodromo: 'escalada',
  }),
);

/**
 * The presets a search finds, by name or by how they are recorded, word by word and with their other
 * names (`search.ts`); those found by name first. All when empty. Without the archived ones
 * (`hidden`, their names), or only those with `archived`.
 */
export function searchCardioCatalog(query: string, hidden: readonly string[] = [], archived = false): CardioPreset[] {
  const search = parseSearch(query, CARDIO_SYNONYMS);
  const out = new Set(hidden);
  return CARDIO_CATALOG.filter((p) => out.has(p.name) === archived)
    .map((preset) => ({ preset, rank: searchRank(search, [[preset.name], [presetTrackingLabel(preset)]]) }))
    .filter((r): r is { preset: CardioPreset; rank: number } => r.rank !== null)
    .sort((a, b) => a.rank - b.rank)
    .map((r) => r.preset);
}

/** What a cardio ticked by hand says it was (1.8.1): «45 min», «1 h», «1 h 30 min». */
export function formatDoneMinutes(minutes: number): string {
  const whole = Math.max(0, Math.round(minutes));
  const hours = Math.floor(whole / 60);
  const rest = whole % 60;
  if (hours === 0) return `${rest} min`;
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`;
}

/** The archived presets as they are stored: names of the catalog, each once, in its order. Anything else is dropped. */
export function parseHiddenPresets(raw: string | null | undefined): string[] {
  let names: unknown;
  try {
    names = JSON.parse(raw ?? '[]');
  } catch {
    return [];
  }
  if (!Array.isArray(names)) return [];
  const wanted = new Set(names);
  return CARDIO_CATALOG.filter((p) => wanted.has(p.name)).map((p) => p.name);
}

/** The archived names with one more, or with one less (`hidden` false: it is back in the catalog). */
export function setPresetHidden(current: readonly string[], name: string, hidden: boolean): string[] {
  const rest = current.filter((n) => n !== name);
  return parseHiddenPresets(JSON.stringify(hidden ? [...rest, name] : rest));
}

/**
 * The activity of the user that a preset picked in Hoy stands for, so that doing «Caminar» twice does
 * not leave two: one with its name and its way of recording (the plan may be the user's own). The
 * one «sin día» first, then the oldest. Null when there is none: it is added «sin día».
 */
export function activityOfPreset<A extends { id: number; weekday: number | null; name: string; tracking: CardioTracking }>(
  preset: CardioPreset,
  activities: readonly A[],
): A | null {
  const name = normalizeForSearch(preset.name);
  const same = activities.filter((a) => a.tracking === preset.tracking && normalizeForSearch(a.name.trim()) === name);
  const noDay = same.filter((a) => a.weekday === null);
  const pool = noDay.length > 0 ? noDay : same;
  return pool.length > 0 ? pool.reduce((min, a) => (a.id < min.id ? a : min)) : null;
}

/** What a picked preset is saved as: no target, intensity or notes, and the default plan of its kind. */
export function presetFields(preset: CardioPreset): {
  name: string;
  target: null;
  intensity: null;
  notes: null;
  tracking: CardioTracking;
  plan: CardioPlan | null;
  sprint: SprintPlan | null;
} {
  return {
    name: preset.name,
    target: null,
    intensity: null,
    notes: null,
    tracking: preset.tracking,
    plan: preset.tracking === 'timer' ? DEFAULT_PLANS[preset.plan ?? 'liss'] : null,
    sprint: preset.tracking === 'sprint' ? DEFAULT_SPRINT_PLAN : null,
  };
}
