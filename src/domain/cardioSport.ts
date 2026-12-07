import { normalizeForSearch } from './format';

/**
 * The sport of a cardio activity, read from its name: it only picks the icon («Bici estática» is
 * done with the timer, but it is a bike). Null when the name says nothing: the icon is then that of
 * how it is recorded. Since 1.8.6 every activity of the catalog but «Elíptica» has one: those that are
 * only ticked all wore the same tick in a circle.
 */
export type CardioSport =
  | 'bike'
  | 'swim'
  | 'row'
  | 'ski'
  | 'surf'
  | 'kayak'
  | 'skate'
  | 'stairs'
  | 'climb'
  | 'soccer'
  | 'basket'
  | 'tennis'
  | 'racket'
  | 'box'
  | 'martial'
  | 'dance'
  | 'yoga'
  | 'stretch'
  | 'rope'
  | 'hiit'
  | 'nordic'
  | 'run'
  | 'hike'
  | 'walk';

/**
 * The beginnings of words that tell each sport, checked in this order, so that «Andar en bici» is a
 * bike ride and «Correr y caminar» a run. A word must start with them: «extremo» is not rowing, and
 * «escaladora» (the stair machine) is not «escalada». Running, hiking and walking go last: «Esquí de
 * montaña» is skiing and «Paseo en kayak», paddling.
 */
const SPORT_WORDS: readonly (readonly [CardioSport, readonly string[]])[] = [
  ['bike', ['bici', 'bike', 'cicl', 'spinning', 'pedale']],
  ['swim', ['nadar', 'natacion', 'piscina', 'swim']],
  ['row', ['remo', 'row']],
  ['ski', ['esqui', 'skiing', 'snowboard']],
  ['surf', ['surf', 'windsurf', 'kitesurf', 'bodyboard']],
  ['kayak', ['piragu', 'kayak', 'canoa']],
  ['skate', ['patin', 'roller', 'skate']],
  ['stairs', ['escaladora', 'escalera', 'stepper', 'stair']],
  ['climb', ['escalada', 'escalar', 'boulder', 'rocodromo', 'climbing']],
  ['soccer', ['futbol', 'futsal', 'soccer']],
  ['basket', ['baloncesto', 'basket', 'basquet']],
  ['tennis', ['tenis', 'tennis']],
  ['racket', ['padel', 'paddle', 'squash', 'fronton', 'badminton']],
  ['box', ['box', 'kickbox', 'saco']],
  ['martial', ['marcial', 'karate', 'judo', 'taekwondo', 'mma', 'jiu', 'kung', 'aikido', 'lucha']],
  ['dance', ['baile', 'bailar', 'danza', 'dance', 'zumba', 'ballet']],
  ['yoga', ['yoga', 'pilates', 'meditacion', 'taichi']],
  ['stretch', ['estiramiento', 'estirar', 'stretching', 'movilidad', 'flexibilidad']],
  ['rope', ['comba', 'cuerda']],
  ['hiit', ['hiit', 'tabata', 'crossfit', 'interval', 'burpee', 'salto', 'saltar', 'jumping']],
  ['nordic', ['nordic']],
  ['run', ['correr', 'carrera', 'running', 'run', 'trote', 'trotar', 'footing', 'jogging', 'sprint']],
  ['hike', ['senderismo', 'trekking', 'hiking', 'montana', 'montanismo']],
  ['walk', ['caminar', 'caminata', 'andar', 'paseo', 'pasear', 'walk']],
];

export function cardioSport(name: string): CardioSport | null {
  // Without accents «ñ» is already «n»: «montaña» reads «montana».
  const words = normalizeForSearch(name).split(/[^a-z0-9]+/).filter(Boolean);
  for (const [sport, starts] of SPORT_WORDS) {
    if (words.some((word) => starts.some((start) => word.startsWith(start)))) return sport;
  }
  return null;
}
