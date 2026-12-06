import catalog from '../../../data/seed/catalog.json';
import bigCatalog from '../../../data/seed/exercise-catalog.json';
import { CARDIO_CATALOG, CARDIO_SYNONYMS, searchCardioCatalog } from '../cardioCatalog';
import { COMMON_EXERCISES, EXERCISE_SYNONYMS, searchExercises } from '../exerciseSearch';
import { normalizeForSearch } from '../format';
import { isMuscle, MUSCLE_INFO, type ExerciseMuscles, type Muscle } from '../muscles';
import { matchesSearch, parseSearch, searchRank } from '../search';

describe('search of the pickers (1.8.1): word by word', () => {
  it('finds every word typed, in any order, without accents, capitals or little words', () => {
    expect(matchesSearch('curl mancuernas', 'Curl de bíceps con mancuernas')).toBe(true);
    expect(matchesSearch('MANCUERNAS  curl', 'Curl de bíceps con mancuernas')).toBe(true);
    expect(matchesSearch('curl con manc', 'Curl de bíceps con mancuernas')).toBe(true);
    expect(matchesSearch('press de la banca', 'Press de banca con barra')).toBe(true);
    expect(matchesSearch('remo maquina', 'Remo en máquina')).toBe(true);
    expect(matchesSearch('curl barra', 'Curl de bíceps con mancuernas')).toBe(false);
    expect(matchesSearch('', 'Lo que sea')).toBe(true);
    expect(matchesSearch('  ', 'Lo que sea')).toBe(true);
  });

  it('does not mind plurals on either side', () => {
    expect(matchesSearch('mancuernas', 'Elevaciones laterales mancuerna')).toBe(true);
    expect(matchesSearch('elevacion lateral', 'Elevaciones laterales mancuerna')).toBe(true);
    expect(matchesSearch('flexiones', 'Flexión a plancha lateral')).toBe(true);
    expect(matchesSearch('yogures', 'Yogur griego')).toBe(true);
  });

  it('keeps a search made only of little words, and finds a piece of a word last', () => {
    expect(matchesSearch('de', 'Press de banca')).toBe(true);
    expect(matchesSearch('de', 'Curl martillo')).toBe(false);
    expect(searchRank(parseSearch('cuerna'), [['Curl con mancuernas']])).toBe(1);
    expect(searchRank(parseSearch('curl'), [['Curl con mancuernas']])).toBe(0);
    // Two letters inside a word are noise.
    expect(matchesSearch('ur', 'Curl')).toBe(false);
  });

  it('ranks a thing by its worst word: the name before what it is filed under', () => {
    const fields = [['Press de banca'], ['Pecho', 'Barra'], ['Tríceps']];
    expect(searchRank(parseSearch('press banca'), fields)).toBe(0);
    expect(searchRank(parseSearch('press pecho'), fields)).toBe(1);
    expect(searchRank(parseSearch('press triceps'), fields)).toBe(2);
    expect(searchRank(parseSearch('press gemelo'), fields)).toBeNull();
  });

  it('reads a search also with its synonyms, of one or two words and in the plural', () => {
    const synonyms = new Map([
      ['squat', 'sentadilla'],
      ['press frances', 'rompecraneos'],
    ]);
    expect(parseSearch('squats con barra', synonyms)).toEqual([
      ['squats', 'barra'],
      ['sentadilla', 'barra'],
    ]);
    expect(parseSearch('Press francés', synonyms)).toEqual([['press', 'frances'], ['rompecraneos']]);
    expect(parseSearch('curl', synonyms)).toEqual([['curl']]);
    // Words of JavaScript objects are words like any other.
    expect(parseSearch('constructor', synonyms)).toEqual([['constructor']]);
  });
});

describe('a synonym still being typed (1.8.2)', () => {
  const synonyms = new Map([
    ['natacion', 'nadar'],
    ['nado', 'nadar'],
    ['press frances', 'rompecraneos'],
    ['pullup', 'dominadas'],
    ['pulldown', 'jalon'],
  ]);

  it('reads the last word, from three letters, as what the synonym it starts stands for', () => {
    expect(parseSearch('nat', synonyms)).toEqual([['nat'], ['nadar']]);
    expect(parseSearch('na', synonyms)).toEqual([['na']]);
    expect(parseSearch('pull', synonyms)).toEqual([['pull'], ['dominadas'], ['jalon']]);
    expect(parseSearch('nat piscina', synonyms)).toEqual([['nat', 'piscina']]);
    expect(parseSearch('curso nat', synonyms)).toEqual([['curso', 'nat'], ['curso', 'nadar']]);
  });

  it('leaves alone a whole synonym, one of two words and the little words', () => {
    expect(parseSearch('natacion', synonyms)).toEqual([['natacion'], ['nadar']]);
    expect(parseSearch('pre', synonyms)).toEqual([['pre']]);
    expect(parseSearch('curl con', new Map([['contractora', 'aperturas']]))).toEqual([['curl']]);
  });
});

describe('search of exercises (1.8.1)', () => {
  const seedNames = (catalog.exercises as { name: string; equipment: string | null }[]).map((e) => ({ ...e, primary: [], secondary: [] }));
  const all = [...seedNames, ...bigCatalog]
    .map((e, i) => ({ id: i + 1, name: e.name, equipment: e.equipment as string | null, primary: e.primary as string[], secondary: e.secondary as string[] }))
    .sort((a, b) => (normalizeForSearch(a.name) < normalizeForSearch(b.name) ? -1 : 1));
  const muscles = new Map<number, ExerciseMuscles>(
    all.map((e) => [e.id, { primary: e.primary.filter(isMuscle) as Muscle[], secondary: e.secondary.filter(isMuscle) as Muscle[] }]),
  );
  const names = (query: string) => searchExercises(query, all, muscles).map((e) => e.name);

  it('finds what the testers typed and the old search did not', () => {
    expect(names('remo maquina')).toContain('Remo en máquina');
    expect(names('curl mancuernas')[0]).toBe('Curl de bíceps con mancuernas');
    expect(names('curl con manc')).toContain('Curl de bíceps con mancuernas');
    expect(names('press banca')[0]).toBe('Press de banca con barra');
    expect(names('squat')[0]).toBe('Sentadilla con barra');
    expect(names('press frances')[0]).toBe('Rompecráneos con barra Z');
  });

  it('puts the usual exercises before their rare variants', () => {
    expect(names('sentadilla').slice(0, 3)).toEqual(['Sentadilla con barra', 'Sentadilla sin peso', 'Sentadilla con mancuernas']);
    expect(names('flexiones')[0]).toBe('Flexiones');
    const press = names('press');
    expect(press.indexOf('Press de banca con barra')).toBeLessThan(press.indexOf('Press Arnold'));
    // What starts with the word, before what only has it.
    expect(press.indexOf('Press Arnold')).toBeLessThan(press.indexOf('Push press'));
  });

  it('puts the exercises called like that before those that only train it', () => {
    const triceps = names('triceps');
    expect(triceps[0]).toBe('Extensión de tríceps en polea');
    expect(triceps.indexOf('Patada de tríceps con mancuerna')).toBeLessThan(triceps.indexOf('Rompecráneos con barra Z'));
    expect(triceps.indexOf('Rompecráneos con barra Z')).toBeLessThan(triceps.indexOf('Press de banca con barra'));
    expect(triceps.some((n) => /cu[aá]driceps/i.test(n))).toBe(false);
  });

  it('finds by muscle group and by equipment, and keeps the list as it comes with nothing typed', () => {
    expect(names('espalda')).toContain('Jalón al pecho');
    expect(names('face polea')).toEqual(['Face pull']);
    expect(names('abdominales')).toContain('Plancha');
    expect(names('')).toEqual(all.map((e) => e.name));
    expect(names('zzzz')).toEqual([]);
  });

  it('reads the name of a muscle group as the exercises of that group (1.8.2)', () => {
    const groupsOf = (name: string) => {
      const e = all.find((x) => x.name === name)!;
      return (muscles.get(e.id)?.primary ?? []).map((m) => MUSCLE_INFO[m].group);
    };
    const arms = names('brazos');
    expect(arms.slice(0, 20).every((name) => groupsOf(name).includes('arms'))).toBe(true);
    // The one that only has the word in its name is still found, after them.
    const byName = arms.indexOf('Jalón con brazos rectos');
    expect(byName).toBeGreaterThan(20);
    expect(groupsOf('Jalón con brazos rectos')).not.toContain('arms');
    expect(names('piernas').slice(0, 20).every((name) => groupsOf(name).includes('legs'))).toBe(true);
    expect(names('barriga').length).toBeGreaterThan(5);
    // Two words are not a group asked for: the name comes first, as before.
    expect(names('jalon brazos')[0]).toBe('Jalón con brazos rectos');
  });

  it('knows only exercises of the app as usual ones, and synonyms that lead somewhere', () => {
    const known = new Set(all.map((e) => normalizeForSearch(e.name)));
    for (const name of COMMON_EXERCISES) expect([name, known.has(normalizeForSearch(name))]).toEqual([name, true]);
    for (const [typed] of EXERCISE_SYNONYMS) expect([typed, names(typed).length > 0]).toEqual([typed, true]);
  });
});

describe('search of the cardio catalog (1.8.1)', () => {
  const names = (query: string) => searchCardioCatalog(query).map((p) => p.name);

  it('finds the activities by their other names', () => {
    expect(names('natacion')).toEqual(['Nadar']);
    expect(names('Natación')).toEqual(['Nadar']);
    expect(names('bicicleta estatica')).toEqual(['Bici estática']);
    expect(names('running')).toEqual(['Correr', 'Correr por montaña', 'Correr en cinta']);
    expect(names('remo')).toEqual(['Remo en máquina']);
    expect(names('caminar cinta')).toEqual(['Caminar en cinta']);
  });

  it('finds them while the other name is still being typed (1.8.2)', () => {
    expect(names('nat')).toEqual(['Nadar']);
    expect(names('pisc')).toEqual(['Nadar']);
    expect(names('bicic')[0]).toBe('Bici');
  });

  it('puts what is called like that before what is only recorded like that', () => {
    expect(names('hiit')[0]).toBe('HIIT');
    expect(names('sprints')).toEqual(['Sprints']);
  });

  it('has no synonym that leads nowhere', () => {
    for (const [typed] of CARDIO_SYNONYMS) expect([typed, names(typed).length > 0]).toEqual([typed, true]);
    expect(names('')).toHaveLength(CARDIO_CATALOG.length);
  });
});
