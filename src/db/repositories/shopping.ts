import {
  parseShoppingDays,
  serializeShoppingDays,
  type ShoppingEntry,
  type ShoppingFood,
  type ShoppingItem,
  type ShoppingState,
} from '@/domain/shopping';
import type { IsoWeekday } from '@/domain/types';
import type { Db } from '../db';

/** A row of `shopping_item` as it is, to put it back («Deshacer»). */
export interface ShoppingSnapshot {
  id: number;
  food_id: number | null;
  name: string | null;
  state: ShoppingState;
  changed_at: number;
}

export interface ShoppingData {
  /** The plans: what gives each food of the list its amount. */
  items: ShoppingItem[];
  days: IsoWeekday[];
  entries: ShoppingEntry[];
  /** What can be added by its name: the catalog, and any food a plan or the list still has. */
  foods: ShoppingFood[];
}

/** Everything the shopping list is made of (PLAN.md §5). */
export async function loadShopping(db: Db): Promise<ShoppingData> {
  const items = await db.getAllAsync<ShoppingItem>(
    `SELECT d.food_id AS foodId, f.name AS foodName, CASE WHEN d.plan_id IS NULL THEN d.weekday END AS weekday, d.grams
     FROM diet_item d JOIN food f ON f.id = d.food_id`,
  );
  const settings = await db.getFirstAsync<{ days: string }>('SELECT shopping_days AS days FROM settings WHERE id = 1');
  const entries = await db.getAllAsync<ShoppingEntry>(
    `SELECT s.id, s.food_id AS foodId, COALESCE(f.name, s.name) AS name, s.state, s.changed_at AS changedAt
     FROM shopping_item s LEFT JOIN food f ON f.id = s.food_id`,
  );
  const foods = await db.getAllAsync<ShoppingFood>(
    `SELECT id, name FROM food
     WHERE archived = 0 OR id IN (SELECT food_id FROM diet_item) OR id IN (SELECT food_id FROM shopping_item)
     ORDER BY name COLLATE NOCASE`,
  );
  return { items, days: parseShoppingDays(settings?.days ?? null), entries, foods };
}

export async function setShoppingDays(db: Db, days: readonly IsoWeekday[]): Promise<void> {
  await db.runAsync('UPDATE settings SET shopping_days = ? WHERE id = 1', serializeShoppingDays(days));
}

/** A food goes to the list, to buy: one row per food, whatever it was before. */
export async function addFoodToList(db: Db, foodId: number, now: number): Promise<void> {
  await db.runAsync(
    `INSERT INTO shopping_item (food_id, state, changed_at) VALUES (?, 'pending', ?)
     ON CONFLICT(food_id) DO UPDATE SET state = 'pending', changed_at = excluded.changed_at`,
    foodId,
    now,
  );
}

/** Something written by hand: `name` already tidy (cleanShoppingName) and not in the list (resolveWritten). */
export async function addWrittenToList(db: Db, name: string, now: number): Promise<void> {
  await db.runAsync("INSERT INTO shopping_item (name, state, changed_at) VALUES (?, 'pending', ?)", name, now);
}

/** Bought, or back to the list. */
export async function setShoppingState(db: Db, id: number, state: 'pending' | 'bought', now: number): Promise<void> {
  await db.runAsync('UPDATE shopping_item SET state = ?, changed_at = ? WHERE id = ?', state, now, id);
}

/**
 * «Quitar de la lista», without buying it. A food some weekday's plan has is remembered as left at
 * home, so «Preparar la compra» does not tick it again; anything else, and whatever is taken away
 * from «Comprado», is forgotten. Gives the row back as it was, for «Deshacer».
 */
export async function removeFromList(db: Db, id: number, now: number): Promise<ShoppingSnapshot | null> {
  const row = await db.getFirstAsync<ShoppingSnapshot>('SELECT id, food_id, name, state, changed_at FROM shopping_item WHERE id = ?', id);
  if (!row) return null;
  const planned =
    row.state === 'pending' &&
    row.food_id !== null &&
    (await db.getFirstAsync<{ id: number }>('SELECT id FROM diet_item WHERE food_id = ? AND plan_id IS NULL LIMIT 1', row.food_id)) !== null;
  if (planned) await db.runAsync("UPDATE shopping_item SET state = 'home', changed_at = ? WHERE id = ?", now, id);
  else await db.runAsync('DELETE FROM shopping_item WHERE id = ?', id);
  return row;
}

/** Undoes `removeFromList`. A food deleted meanwhile is skipped. */
export async function restoreToList(db: Db, row: ShoppingSnapshot): Promise<void> {
  await db.runAsync(
    `INSERT OR REPLACE INTO shopping_item (id, food_id, name, state, changed_at)
     SELECT ?, ?, ?, ?, ? WHERE ? IS NULL OR EXISTS (SELECT 1 FROM food WHERE id = ?)`,
    row.id,
    row.food_id,
    row.name,
    row.state,
    row.changed_at,
    row.food_id,
    row.food_id,
  );
}

/**
 * «Pasar a la lista» of «Preparar la compra»: each food of the plan ticked goes to the list (also the
 * ones bought the last time: this is the weekly reset) and each one unticked is left at home. What
 * the list has that the plan does not ask for those days is not touched.
 */
export async function applyShoppingReview(db: Db, rows: readonly { foodId: number; checked: boolean }[], now: number): Promise<void> {
  await db.withTransactionAsync(async () => {
    for (const row of rows) {
      const state: ShoppingState = row.checked ? 'pending' : 'home';
      await db.runAsync(
        `INSERT INTO shopping_item (food_id, state, changed_at) VALUES (?, ?, ?)
         ON CONFLICT(food_id) DO UPDATE SET state = excluded.state, changed_at = excluded.changed_at
         WHERE shopping_item.state <> excluded.state`,
        row.foodId,
        state,
        now,
      );
    }
  });
}
