import { formatNumber, NBSP, normalizeForSearch } from './format';
import { ISO_WEEKDAYS, weekdaysLabel } from './schedule';
import { parseSearch, searchRank, startsWith } from './search';
import type { IsoWeekday } from './types';

/**
 * «Lista de la compra» (PLAN.md §5). Since 1.8.4 the list is the user's: it holds what they put in
 * it, by hand or from «Preparar la compra», and what is bought leaves it. What the plan still gives
 * is the amount of each of its foods: the grams of the chosen weekdays, worked out every time, so a
 * row of the list is a link to a food and never a copy of its grams.
 *
 * The days are weekdays, not dates: the plan of a weekday repeats every week, so any seven days in a
 * row are each of them once. The plans of a day of the user's («Comida fuera») belong to no weekday
 * and are not bought for.
 */
export interface ShoppingItem {
  foodId: number;
  foodName: string;
  /** Null in a food of a plan of the user's. */
  weekday: IsoWeekday | null;
  grams: number;
}

/** `home` (only a food of the plan): unticked in «Preparar la compra», and so left out of it next time. */
export type ShoppingState = 'pending' | 'bought' | 'home';

/** Something of the list, as it is kept: a food, or a text written by hand. */
export interface ShoppingEntry {
  id: number;
  foodId: number | null;
  /** The name of the food, or what was written. */
  name: string;
  state: ShoppingState;
  changedAt: number;
}

/** A tile of the list. `grams` is what the plan asks of it for the chosen days, if anything. */
export interface ShoppingTile {
  id: number;
  foodId: number | null;
  name: string;
  grams: number | null;
}

export interface ShoppingFood {
  id: number;
  name: string;
}

/** A food of the plan in «Preparar la compra». */
export interface ReviewRow {
  foodId: number;
  name: string;
  grams: number;
  checked: boolean;
}

export const SHOPPING_NAME_MAX = 40;

/** Every weekday, the list as it starts. */
export const ALL_SHOPPING_DAYS = ISO_WEEKDAYS.join('');

/** The days of the list as they are kept: «1234567», «135». Anything else in the text is ignored. */
export function parseShoppingDays(text: string | null): IsoWeekday[] {
  return ISO_WEEKDAYS.filter((day) => (text ?? '').includes(String(day)));
}

export const serializeShoppingDays = (days: readonly IsoWeekday[]): string => ISO_WEEKDAYS.filter((day) => days.includes(day)).join('');

const byName = (a: { name: string; id: number }, b: { name: string; id: number }) => {
  const [x, y] = [normalizeForSearch(a.name), normalizeForSearch(b.name)];
  return x < y ? -1 : x > y ? 1 : a.id - b.id;
};

/** The grams of each food over the chosen days; a food that adds up to nothing is not there. */
export function planGrams(items: readonly ShoppingItem[], days: readonly IsoWeekday[]): Map<number, number> {
  const sums = new Map<number, number>();
  for (const item of items) {
    if (item.weekday === null || !days.includes(item.weekday)) continue;
    sums.set(item.foodId, (sums.get(item.foodId) ?? 0) + item.grams);
  }
  const grams = new Map<number, number>();
  for (const [foodId, sum] of sums) {
    const rounded = Math.round(sum * 10) / 10;
    if (rounded > 0) grams.set(foodId, rounded);
  }
  return grams;
}

/**
 * The list: what is left to buy, by name without accents, and what was bought, the last first (a
 * tile tapped by mistake is the first one there).
 */
export function shoppingList(
  entries: readonly ShoppingEntry[],
  items: readonly ShoppingItem[],
  days: readonly IsoWeekday[],
): { pending: ShoppingTile[]; bought: ShoppingTile[] } {
  const grams = planGrams(items, days);
  const tile = (e: ShoppingEntry): ShoppingTile => ({
    id: e.id,
    foodId: e.foodId,
    name: e.name,
    grams: e.foodId === null ? null : (grams.get(e.foodId) ?? null),
  });
  return {
    pending: entries.filter((e) => e.state === 'pending').map(tile).sort(byName),
    bought: entries
      .filter((e) => e.state === 'bought')
      .sort((a, b) => b.changedAt - a.changedAt || b.id - a.id)
      .map(tile),
  };
}

/**
 * «Preparar la compra»: what the plan asks for the chosen days, each food ticked unless the last
 * time it was left out («ya lo tengo»). A food new to the plan, or bought the last time, comes ticked.
 */
export function shoppingReview(entries: readonly ShoppingEntry[], items: readonly ShoppingItem[], days: readonly IsoWeekday[]): ReviewRow[] {
  const grams = planGrams(items, days);
  const atHome = new Set(entries.filter((e) => e.state === 'home' && e.foodId !== null).map((e) => e.foodId));
  const names = new Map(items.map((i) => [i.foodId, i.foodName]));
  return [...grams]
    .map(([foodId, g]) => ({ foodId, name: names.get(foodId) ?? '', grams: g, checked: !atHome.has(foodId) }))
    .sort((a, b) => byName({ name: a.name, id: a.foodId }, { name: b.name, id: b.foodId }));
}

/** An amount to buy: «840 g», and in kilos from one on («1,26 kg»), as food is sold. */
export function shoppingAmount(grams: number): { value: string; unit: 'g' | 'kg' } {
  if (grams >= 999.5) return { value: formatNumber(grams / 1000, 2), unit: 'kg' };
  return { value: formatNumber(grams, grams < 100 ? 1 : 0), unit: 'g' };
}

/** «1,26 kg», in one piece. */
export function shoppingAmountText(grams: number): string {
  const { value, unit } = shoppingAmount(grams);
  return `${value}${NBSP}${unit}`;
}

/** The label of what is left: «Quedan 15», «Queda 1»; null with nothing left. */
export function shoppingLabel(left: number): string | null {
  return left <= 0 ? null : left === 1 ? 'Queda 1' : `Quedan ${left}`;
}

/** The days «Preparar la compra» is for, inside its row: «7 días», «lunes y jueves», «ningún día». */
export function shoppingDaysLabel(days: readonly IsoWeekday[]): string {
  const chosen = ISO_WEEKDAYS.filter((day) => days.includes(day));
  if (chosen.length === 0) return 'ningún día';
  return chosen.length === ISO_WEEKDAYS.length ? '7 días' : weekdaysLabel(chosen).toLowerCase();
}

/** What is left to buy as text to send; null with nothing left. */
export function shoppingText(pending: readonly ShoppingTile[]): string | null {
  if (pending.length === 0) return null;
  const lines = pending.map((t) => (t.grams === null ? `- ${t.name}` : `- ${t.name}: ${shoppingAmount(t.grams).value} ${shoppingAmount(t.grams).unit}`));
  return ['Lista de la compra', '', ...lines].join('\n');
}

/** What is written by hand as it is kept: one line, no spaces around, a capital first. */
export function cleanShoppingName(text: string): string {
  const name = text.replace(/\s+/g, ' ').trim().slice(0, SHOPPING_NAME_MAX).trim();
  return name.charAt(0).toUpperCase() + name.slice(1);
}

/** What a suggestion, or a text written, turns out to be. */
export type ShoppingTarget = { kind: 'food'; foodId: number } | { kind: 'entry'; id: number } | { kind: 'new'; name: string };

export interface ShoppingSuggestion {
  key: string;
  target: ShoppingTarget;
  name: string;
  grams: number | null;
  /** Why it is offered: «Del plan», «Comprado otras veces»; or «En la lista», and then it cannot be added. */
  note: string | null;
  listed: boolean;
}

const IN_LIST = 'En la lista';
const BOUGHT_BEFORE = 'Comprado otras veces';
const OF_PLAN = 'Del plan';

/** Everything that can be added by its name: the foods (with what the list knows of each) and what was written by hand. */
function candidates(entries: readonly ShoppingEntry[], foods: readonly ShoppingFood[], grams: ReadonlyMap<number, number>): ShoppingSuggestion[] {
  const ofFood = new Map(entries.filter((e) => e.foodId !== null).map((e) => [e.foodId, e]));
  const out: ShoppingSuggestion[] = foods.map((food) => {
    const state = ofFood.get(food.id)?.state;
    const amount = grams.get(food.id) ?? null;
    return {
      key: `food-${food.id}`,
      target: { kind: 'food', foodId: food.id },
      name: food.name,
      grams: amount,
      note: state === 'pending' ? IN_LIST : state === 'bought' ? BOUGHT_BEFORE : amount !== null ? OF_PLAN : null,
      listed: state === 'pending',
    };
  });
  for (const e of entries) {
    if (e.foodId !== null) continue;
    out.push({
      key: `entry-${e.id}`,
      target: { kind: 'entry', id: e.id },
      name: e.name,
      grams: null,
      note: e.state === 'pending' ? IN_LIST : BOUGHT_BEFORE,
      listed: e.state === 'pending',
    });
  }
  return out;
}

const sameName = (a: string, b: string) => normalizeForSearch(cleanShoppingName(a)) === normalizeForSearch(cleanShoppingName(b));

/**
 * What to offer while something is being written: the foods and the things bought before that match,
 * the best match first, and the text as it is («Añadir «pilas»») unless something is called just that.
 */
export function shoppingSuggestions(
  query: string,
  entries: readonly ShoppingEntry[],
  foods: readonly ShoppingFood[],
  grams: ReadonlyMap<number, number>,
  limit = 8,
): ShoppingSuggestion[] {
  const name = cleanShoppingName(query);
  if (name === '') return [];
  const search = parseSearch(name);
  const all = candidates(entries, foods, grams);
  const found = all
    .map((s) => ({ s, rank: searchRank(search, [[s.name]]) }))
    .filter((x): x is { s: ShoppingSuggestion; rank: number } => x.rank !== null)
    .sort(
      (a, b) =>
        a.rank - b.rank ||
        Number(startsWith(search, b.s.name)) - Number(startsWith(search, a.s.name)) ||
        // What the list already knows (of the plan, bought before) ahead of the rest of the catalog.
        Number(b.s.note !== null) - Number(a.s.note !== null) ||
        byName({ name: a.s.name, id: 0 }, { name: b.s.name, id: 0 }),
    )
    .slice(0, limit)
    .map((x) => x.s);
  if (all.some((s) => sameName(s.name, name))) return found;
  return [...found, { key: 'new', target: { kind: 'new', name }, name, grams: null, note: null, listed: false }];
}

/**
 * What a text written and sent is: the food or the thing of that name (without accents or capitals)
 * if there is one, so the list never has two «Arroz»; otherwise something new. Null with no text.
 */
export function resolveWritten(
  text: string,
  entries: readonly ShoppingEntry[],
  foods: readonly ShoppingFood[],
): { target: ShoppingTarget; name: string; listed: boolean } | null {
  const name = cleanShoppingName(text);
  if (name === '') return null;
  const match = candidates(entries, foods, new Map()).find((s) => sameName(s.name, name));
  return match ? { target: match.target, name: match.name, listed: match.listed } : { target: { kind: 'new', name }, name, listed: false };
}
