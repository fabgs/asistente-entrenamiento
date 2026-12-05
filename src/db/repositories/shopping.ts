import { parseShoppingDays, serializeShoppingDays, type ShoppingItem } from '@/domain/shopping';
import type { IsoWeekday } from '@/domain/types';
import type { Db } from '../db';

/** Everything the shopping list is made of (PLAN.md §5): the plans, the days it is for and what is ticked. */
export async function loadShopping(db: Db): Promise<{ items: ShoppingItem[]; days: IsoWeekday[]; bought: Set<number> }> {
  const items = await db.getAllAsync<ShoppingItem>(
    `SELECT d.food_id AS foodId, f.name AS foodName, CASE WHEN d.plan_id IS NULL THEN d.weekday END AS weekday, d.grams
     FROM diet_item d JOIN food f ON f.id = d.food_id`,
  );
  const settings = await db.getFirstAsync<{ days: string }>('SELECT shopping_days AS days FROM settings WHERE id = 1');
  const ticks = await db.getAllAsync<{ foodId: number }>('SELECT food_id AS foodId FROM shopping_tick');
  return { items, days: parseShoppingDays(settings?.days ?? null), bought: new Set(ticks.map((t) => t.foodId)) };
}

export async function setShoppingDays(db: Db, days: readonly IsoWeekday[]): Promise<void> {
  await db.runAsync('UPDATE settings SET shopping_days = ? WHERE id = 1', serializeShoppingDays(days));
}

export async function setBought(db: Db, foodId: number, bought: boolean): Promise<void> {
  if (bought) await db.runAsync('INSERT OR IGNORE INTO shopping_tick (food_id) VALUES (?)', foodId);
  else await db.runAsync('DELETE FROM shopping_tick WHERE food_id = ?', foodId);
}

/** «Desmarcar todo»: gives back what was ticked, for «Deshacer». It also drops the ticks of foods no longer in the list. */
export async function clearBought(db: Db): Promise<number[]> {
  const ticks = await db.getAllAsync<{ foodId: number }>('SELECT food_id AS foodId FROM shopping_tick');
  await db.runAsync('DELETE FROM shopping_tick');
  return ticks.map((t) => t.foodId);
}

/** Undoes `clearBought`. A food deleted meanwhile is skipped. */
export async function restoreBought(db: Db, foodIds: readonly number[]): Promise<void> {
  await db.withTransactionAsync(async () => {
    for (const id of foodIds) {
      await db.runAsync('INSERT OR IGNORE INTO shopping_tick (food_id) SELECT id FROM food WHERE id = ?', id);
    }
  });
}
