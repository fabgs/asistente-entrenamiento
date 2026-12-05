import { formatNumber, normalizeForSearch } from './format';
import { ISO_WEEKDAYS, weekdaysLabel } from './schedule';
import type { IsoWeekday } from './types';

/**
 * «Lista de la compra» (1.7.0, PLAN.md §5): what the plans of the chosen weekdays add up to, one row
 * per food. The days are weekdays, not dates: the plan of a weekday repeats every week, so any seven
 * days in a row are each of them once, and «the next 7» is all of them. The plans of a day of the
 * user's («Comida fuera») belong to no weekday and are not bought for.
 */
export interface ShoppingItem {
  foodId: number;
  foodName: string;
  /** Null in a food of a plan of the user's. */
  weekday: IsoWeekday | null;
  grams: number;
}

export interface ShoppingRow {
  foodId: number;
  name: string;
  grams: number;
  bought: boolean;
}

/** Every weekday, the list as it starts. */
export const ALL_SHOPPING_DAYS = ISO_WEEKDAYS.join('');

/** The days of the list as they are kept: «1234567», «135». Anything else in the text is ignored. */
export function parseShoppingDays(text: string | null): IsoWeekday[] {
  return ISO_WEEKDAYS.filter((day) => (text ?? '').includes(String(day)));
}

export const serializeShoppingDays = (days: readonly IsoWeekday[]): string => ISO_WEEKDAYS.filter((day) => days.includes(day)).join('');

/**
 * The list: the grams of each food over the chosen days, by name without accents. A tick is of the
 * food, whatever its amount: it stays when the days or the plan change, and a food that leaves the
 * plans leaves the list.
 */
export function shoppingList(items: readonly ShoppingItem[], days: readonly IsoWeekday[], bought: ReadonlySet<number>): ShoppingRow[] {
  const rows = new Map<number, ShoppingRow>();
  for (const item of items) {
    if (item.weekday === null || !days.includes(item.weekday)) continue;
    const row = rows.get(item.foodId);
    if (row) row.grams += item.grams;
    else rows.set(item.foodId, { foodId: item.foodId, name: item.foodName, grams: item.grams, bought: bought.has(item.foodId) });
  }
  return [...rows.values()]
    .map((row) => ({ ...row, grams: Math.round(row.grams * 10) / 10 }))
    .filter((row) => row.grams > 0)
    .sort((a, b) => {
      const [x, y] = [normalizeForSearch(a.name), normalizeForSearch(b.name)];
      return x < y ? -1 : x > y ? 1 : a.foodId - b.foodId;
    });
}

/** An amount to buy: «840 g», and in kilos from one on («1,26 kg»), as food is sold. */
export function shoppingAmount(grams: number): { value: string; unit: 'g' | 'kg' } {
  if (grams >= 999.5) return { value: formatNumber(grams / 1000, 2), unit: 'kg' };
  return { value: formatNumber(grams, grams < 100 ? 1 : 0), unit: 'g' };
}

/** The label of the list: «Quedan 15», «Queda 1», «Todo comprado»; null with nothing in it. */
export function shoppingLabel(rows: readonly ShoppingRow[]): string | null {
  if (rows.length === 0) return null;
  const left = rows.filter((r) => !r.bought).length;
  return left === 0 ? 'Todo comprado' : left === 1 ? 'Queda 1' : `Quedan ${left}`;
}

/** What is left to buy as text to send; null with nothing left. */
export function shoppingText(rows: readonly ShoppingRow[], days: readonly IsoWeekday[]): string | null {
  const left = rows.filter((r) => !r.bought);
  if (left.length === 0) return null;
  const chosen = ISO_WEEKDAYS.filter((day) => days.includes(day));
  const names = weekdaysLabel(chosen).toLowerCase();
  const forDays = chosen.length === ISO_WEEKDAYS.length ? '7 días' : chosen.length === 1 ? `el ${names}` : names;
  const lines = left.map((r) => {
    const { value, unit } = shoppingAmount(r.grams);
    return `- ${r.name}: ${value} ${unit}`;
  });
  return [`Lista de la compra para ${forDays}`, '', ...lines].join('\n');
}
