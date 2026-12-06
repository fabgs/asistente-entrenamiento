import catalog from '../../../data/seed/catalog.json';
import bigCatalog from '../../../data/seed/exercise-catalog.json';
import { normalizeForSearch } from '@/domain/format';
import { MUSCLE_KEYS, sortMuscles, type Muscle } from '@/domain/muscles';

/** As the app would find two names alike: no accents, capitals, spaces or signs. */
const fold = (name: string) => normalizeForSearch(name).replace(/[^a-z0-9]/g, '');

describe('big exercise catalog (data/seed/exercise-catalog.json, PLAN.md §13 phase 39)', () => {
  it('has hundreds of exercises, each with a name, a type and its equipment', () => {
    expect(bigCatalog.length).toBeGreaterThan(300);
    for (const e of bigCatalog) {
      expect(e.name.trim()).toBe(e.name);
      expect(e.name.length).toBeGreaterThan(2);
      expect(['external', 'bodyweight']).toContain(e.type);
      expect(e.equipment.trim()).not.toBe('');
      // «Peso corporal (+ lastre)» is what its equipment says, never a bar or a machine.
      if (e.equipment === 'peso_corporal') expect(e.type).toBe('bodyweight');
    }
  });

  it('gives every exercise muscles of ours: a primary one, none twice, in the order of the app', () => {
    const known = new Set<string>(MUSCLE_KEYS);
    for (const e of bigCatalog) {
      const all = [...e.primary, ...e.secondary];
      expect(e.primary.length).toBeGreaterThan(0);
      expect(all.filter((m) => !known.has(m))).toEqual([]);
      expect(new Set(all).size).toBe(all.length);
      expect(e.primary).toEqual(sortMuscles(e.primary as Muscle[]));
      expect(e.secondary).toEqual(sortMuscles(e.secondary as Muscle[]));
    }
  });

  it('repeats no name, among its own or with the first catalog (exercise.name is unique)', () => {
    const names = [...catalog.exercises, ...bigCatalog].map((e) => fold(e.name));
    const repeated = names.filter((name, i) => names.indexOf(name) !== i);
    expect(repeated).toEqual([]);
  });
});
