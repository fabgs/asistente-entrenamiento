import { normalizeForSearch } from './format';

/**
 * The search of the pickers (1.8.1, PLAN.md §12): word by word, in any order, without minding accents,
 * case, plurals or the little words («curl con manc» finds «Curl de bíceps con mancuernas»). Before,
 * the whole phrase had to be in the name as typed, and «press banca» found nothing.
 */

/** Words that say nothing: «press de banca» and «press banca» are the same search. */
const FILLERS = new Set(['a', 'al', 'con', 'de', 'del', 'el', 'en', 'la', 'las', 'los', 'para', 'por', 'y']);

const wordsOf = (text: string): string[] => normalizeForSearch(text).split(/[^a-z0-9]+/).filter(Boolean);

/** The word and its singular («mancuernas» → «mancuerna», «flexiones» → «flexion»), longest first. */
function stems(word: string): string[] {
  const out = [word];
  if (word.length > 3 && word.endsWith('s')) out.push(word.slice(0, -1));
  if (word.length > 5 && word.endsWith('es')) out.push(word.slice(0, -2));
  return out;
}

/** Other ways of saying something, as typed (without accents) → what the lists call it. */
export type SearchSynonyms = ReadonlyMap<string, string>;

/** A search ready to match: the ways of reading it (as typed, and with its synonyms), each as words. */
export type ParsedSearch = readonly (readonly string[])[];

function withSynonyms(words: readonly string[], synonyms: SearchSynonyms): string[] | null {
  const out: string[] = [];
  let changed = false;
  for (let i = 0; i < words.length; ) {
    // Two words first («press frances»), then one, also in the singular («squats»).
    const pair = i + 1 < words.length ? synonyms.get(`${words[i]} ${words[i + 1]}`) : undefined;
    const single = pair === undefined ? stems(words[i]).map((w) => synonyms.get(w)).find((s) => s !== undefined) : undefined;
    const found = pair ?? single;
    if (found !== undefined) {
      out.push(...wordsOf(found));
      changed = true;
      i += pair !== undefined ? 2 : 1;
    } else {
      out.push(words[i]);
      i += 1;
    }
  }
  return changed ? out : null;
}

/**
 * A synonym still being typed (1.8.2: «nat» found nothing until «natacion» was whole): the last word,
 * from three letters, read as each thing a one-word synonym starting like that stands for. At most three.
 */
function halfTypedSynonyms(words: readonly string[], synonyms: SearchSynonyms): string[][] {
  const last = words[words.length - 1];
  if (last === undefined || last.length < 3 || FILLERS.has(last)) return [];
  const meanings = new Set<string>();
  for (const [key, meaning] of synonyms) {
    if (key.length > last.length && !key.includes(' ') && key.startsWith(last)) meanings.add(meaning);
    if (meanings.size === 3) break;
  }
  return [...meanings].map((meaning) => [...words.slice(0, -1), ...wordsOf(meaning)].filter((w) => !FILLERS.has(w)));
}

const NONE: SearchSynonyms = new Map();

/** Empty (no readings) when there is nothing to look for: everything matches. */
export function parseSearch(query: string, synonyms: SearchSynonyms = NONE): ParsedSearch {
  const typed = wordsOf(query);
  if (typed.length === 0) return [];
  const meaningful = typed.filter((w) => !FILLERS.has(w));
  const words = meaningful.length > 0 ? meaningful : typed;
  const other = withSynonyms(typed, synonyms)?.filter((w) => !FILLERS.has(w));
  return [words, ...(other && other.length > 0 ? [other] : []), ...halfTypedSynonyms(typed, synonyms).filter((r) => r.length > 0)];
}

/**
 * How well a thing matches: 0 is best, null is no match. `fields` are its texts from most to least
 * telling (the name; then what it is filed under). Every word must be somewhere, as the start of one
 * of the words there; the thing is as good as its worst word. A word found only inside another
 * («cuerna») still counts, after everything else.
 */
export function searchRank(search: ParsedSearch, fields: readonly (readonly string[])[]): number | null {
  if (search.length === 0) return 0;
  const tiers = fields.map((texts) => texts.flatMap(wordsOf));
  let best: number | null = null;
  for (const words of search) {
    let worst = 0;
    for (const word of words) {
      const forms = stems(word);
      let at = tiers.findIndex((tier) => tier.some((t) => forms.some((f) => t.startsWith(f))));
      if (at < 0 && word.length >= 3) {
        const inside = tiers.findIndex((tier) => tier.some((t) => t.includes(word)));
        if (inside >= 0) at = tiers.length + inside;
      }
      if (at < 0) {
        worst = -1;
        break;
      }
      worst = Math.max(worst, at);
    }
    if (worst >= 0 && (best === null || worst < best)) best = worst;
  }
  return best;
}

/** Whether the first word typed starts the first text: «press» before «Floor press». */
export function startsWith(search: ParsedSearch, text: string): boolean {
  const first = wordsOf(text)[0];
  return first !== undefined && search.some((words) => stems(words[0]).some((f) => first.startsWith(f)));
}

/** A plain filter by one text (the foods): every word typed, in any order. */
export const matchesSearch = (query: string, text: string): boolean => searchRank(parseSearch(query), [[text]]) !== null;
