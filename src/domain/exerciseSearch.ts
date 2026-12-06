import { formatEquipment, normalizeForSearch } from './format';
import { MUSCLE_GROUPS, MUSCLE_INFO, muscleLabel, type ExerciseMuscles } from './muscles';
import { parseSearch, searchRank, startsWith, type SearchSynonyms } from './search';

/**
 * The search of the exercise pickers (1.8.1): by name, by muscle, by muscle group or by equipment,
 * word by word, and in an order that helps with hundreds of exercises: what is called like that
 * before what only trains that, and the usual exercises before their rare variants («sentadilla»
 * starts with «Sentadilla con barra», not with «Sentadilla al cajón con cadenas»).
 */

/** How people call things that the catalog calls otherwise (keys as typed, without accents, singular). */
export const EXERCISE_SYNONYMS: SearchSynonyms = new Map(
  Object.entries({
    squat: 'sentadilla',
    deadlift: 'peso muerto',
    pushup: 'flexiones',
    'push up': 'flexiones',
    lagartija: 'flexiones',
    pullup: 'dominadas',
    'pull up': 'dominadas',
    chinup: 'dominadas supinas',
    'chin up': 'dominadas supinas',
    dip: 'fondos',
    lunge: 'zancadas',
    estocada: 'zancadas',
    desplante: 'zancadas',
    bench: 'banca',
    'bench press': 'press banca',
    'press frances': 'rompecraneos',
    skullcrusher: 'rompecraneos',
    'leg press': 'prensa piernas',
    'leg curl': 'curl femoral',
    'leg extension': 'extensiones cuadriceps',
    'lat pulldown': 'jalon pecho',
    pulldown: 'jalon',
    row: 'remo',
    shrug: 'encogimientos',
    plank: 'plancha',
    fly: 'aperturas',
    flye: 'aperturas',
    'reverse fly': 'pajaros',
    contractora: 'aperturas maquina',
    kickback: 'patada',
    hammer: 'martillo',
    scott: 'predicador',
    ohp: 'press militar',
    'overhead press': 'press militar',
    // Muscles, as the app files them.
    abs: 'abdomen',
    abdominal: 'abdomen',
    pectoral: 'pecho',
    deltoide: 'hombro',
    femoral: 'isquios',
    isquiotibial: 'isquios',
    pantorrilla: 'gemelo',
    barriga: 'abdomen',
    tripa: 'abdomen',
    culo: 'gluteo',
    trasero: 'gluteo',
    soleo: 'gemelo',
    // Equipment.
    smith: 'multipower',
    cable: 'polea',
    banda: 'goma',
    elastico: 'goma',
    'pesa rusa': 'kettlebell',
    pelota: 'fitball',
  }),
);

/** The exercises most people look for: with the same match, they go first, in this order. */
export const COMMON_EXERCISES: readonly string[] = [
  'Sentadilla con barra',
  'Sentadilla sin peso',
  'Sentadilla con mancuernas',
  'Sentadilla frontal con barra',
  'Sentadilla búlgara con barra',
  'Sentadilla hack en máquina',
  'Prensa de piernas',
  'Zancadas con mancuernas',
  'Zancadas caminando',
  'Extensiones de cuádriceps en máquina',
  'Curl femoral tumbado',
  'Curl femoral sentado',
  'Peso muerto con barra',
  'Peso muerto sumo',
  'Peso muerto rumano con mancuernas',
  'Peso Muerto Rumano barra',
  'Hip thrust con barra',
  'Puente de glúteo',
  'Abductores en máquina',
  'Aductores en máquina',
  'Gemelos de pie en máquina',
  'Press de banca con barra',
  'Press de banca con mancuernas',
  'Press inclinado con barra',
  'Press inclinado con mancuernas',
  'Press de pecho en máquina',
  'Aperturas con mancuernas',
  'Aperturas en máquina (pec deck)',
  'Cruce de poleas',
  'Flexiones',
  'Fondos paralelas',
  'Fondos en banco',
  'Press militar de pie',
  'Press de hombros con mancuernas',
  'Press de hombros en máquina',
  'Elevaciones laterales mancuerna',
  'Elevaciones laterales en polea',
  'Elevaciones laterales en máquina',
  'Pájaros con mancuernas',
  'Face pull',
  'Dominadas pronas',
  'Jalón al pecho',
  'Remo con barra (90º)',
  'Remo con mancuerna a una mano',
  'Remo sentado en polea baja',
  'Remo en máquina',
  'Encogimientos con mancuernas',
  'Curl de bíceps con barra',
  'Curl de bíceps con mancuernas',
  'Curl martillo',
  'Curl de bíceps en polea',
  'Extensión de tríceps en polea',
  'Rompecráneos con barra Z',
  'Plancha',
  'Plancha lateral',
  'Crunch abdominal',
  'Abdominales (sit-up)',
  'Elevaciones de piernas colgado',
];

const COMMON = new Map(COMMON_EXERCISES.map((name, i) => [normalizeForSearch(name), i]));

const GROUP_LABEL = new Map(MUSCLE_GROUPS.map((g) => [g.key, g.label]));

/**
 * The exercises a search finds, best first; all of them, as they come, when there is nothing typed.
 * `exercises` come in the order to keep among equals (the lists: alphabetical).
 */
export function searchExercises<E extends { id: number; name: string; equipment: string | null }>(
  query: string,
  exercises: readonly E[],
  musclesOf: ReadonlyMap<number, ExerciseMuscles>,
): E[] {
  const search = parseSearch(query, EXERCISE_SYNONYMS);
  if (search.length === 0) return [...exercises];
  // A muscle group asked for by its name (1.8.2): «brazos» is the biceps and triceps exercises, not
  // «Jalón con brazos rectos», which only has the word in its name.
  const asked = new Set(MUSCLE_GROUPS.filter((g) => searchRank(search, [[g.label]]) !== null).map((g) => g.key));
  const found: { exercise: E; order: number; common: number }[] = [];
  for (const exercise of exercises) {
    const muscles = musclesOf.get(exercise.id);
    const primary = muscles?.primary ?? [];
    const groups = [...new Set(primary.map((m) => GROUP_LABEL.get(MUSCLE_INFO[m].group) ?? ''))];
    const rank = searchRank(search, [
      [exercise.name],
      [...primary.map(muscleLabel), ...groups, formatEquipment(exercise.equipment) ?? ''],
      (muscles?.secondary ?? []).map(muscleLabel),
    ]);
    if (rank === null) continue;
    const late = startsWith(search, exercise.name) ? 0 : 2;
    const common = COMMON.get(normalizeForSearch(exercise.name));
    const outside = asked.size > 0 && !primary.some((m) => asked.has(MUSCLE_INFO[m].group)) ? 100 : 0;
    found.push({ exercise, order: outside + rank * 4 + late + (common === undefined ? 1 : 0), common: common ?? 0 });
  }
  // Array.prototype.sort is stable: equals stay as they came.
  return found.sort((a, b) => a.order - b.order || a.common - b.common).map((f) => f.exercise);
}
