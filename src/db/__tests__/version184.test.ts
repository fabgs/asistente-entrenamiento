import { planSource, weekdaySource } from '@/domain/diet';
import { shoppingList, shoppingReview } from '@/domain/shopping';
import type { IsoWeekday } from '@/domain/types';
import type { Db } from '../db';
import { DEMO_SEED } from '../demoSeed';
import { exportBackup, parseBackup, restoreBackup, wipeAllData } from '../maintenance';
import { MIGRATIONS } from '../migrations';
import { addDietItem, archiveFood, createDietPlan, listDietItems, listFoods } from '../repositories/diet';
import {
  addFoodToList,
  addWrittenToList,
  applyShoppingReview,
  loadShopping,
  removeFromList,
  restoreToList,
  setShoppingDays,
  setShoppingState,
} from '../repositories/shopping';
import { importSeed } from '../seed';
import { createTestDb } from './testDb';

const NOW = new Date(2026, 11, 7, 7, 0);
const WEEK: IsoWeekday[] = [1, 2, 3, 4, 5, 6, 7];

async function seeded(): Promise<Db> {
  const db = await createTestDb();
  await importSeed(db, DEMO_SEED, NOW);
  return db;
}

const count = async (db: Db, table: string) => (await db.getFirstAsync<{ n: number }>(`SELECT COUNT(*) AS n FROM ${table}`))!.n;
const tableExists = async (db: Db, table: string) =>
  (await db.getFirstAsync<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'table' AND name = ?", table)) !== null;

/** The list and the review as the screens work them out. */
async function list(db: Db) {
  const data = await loadShopping(db);
  return { ...data, ...shoppingList(data.entries, data.items, data.days), review: shoppingReview(data.entries, data.items, data.days) };
}

/** A database of the version before, with three foods in the plan of Wednesday and one in Friday's. */
async function version21(): Promise<Db> {
  const db = await createTestDb({ upTo: 21 });
  await db.runAsync('INSERT INTO settings (id) VALUES (1)');
  for (const name of ['Arroz', 'Pollo', 'Creatina', 'Salmón']) {
    await db.runAsync('INSERT INTO food (name, fat_per_100g, carbs_per_100g, protein_per_100g) VALUES (?, 1, 1, 1)', name);
  }
  await db.runAsync("INSERT INTO diet_item (weekday, meal, food_id, grams) VALUES (3, 'comida', 1, 120), (3, 'cena', 1, 80), (3, 'comida', 2, 200), (3, 'desayuno', 3, 5), (5, 'cena', 4, 150)");
  return db;
}

describe('migration 22: the list becomes the user\'s (1.8.4)', () => {
  it('starts empty for whoever had nothing ticked, with the same days', async () => {
    const db = await version21();
    await db.runAsync("UPDATE settings SET shopping_days = '35' WHERE id = 1");
    await db.execAsync(MIGRATIONS[21]);
    const { days, pending, bought, review } = await list(db);
    expect(days).toEqual([3, 5]);
    expect([...pending, ...bought]).toEqual([]);
    expect(await tableExists(db, 'shopping_tick')).toBe(false);
    // The plan is all there in «Preparar la compra», ticked.
    expect(review.map((r) => [r.name, r.grams, r.checked])).toEqual([
      ['Arroz', 200, true],
      ['Creatina', 5, true],
      ['Pollo', 200, true],
      ['Salmón', 150, true],
    ]);
  });

  it('keeps the list of whoever was in the middle of a shop: what was left, and what was ticked as bought', async () => {
    const db = await version21();
    await db.runAsync("UPDATE settings SET shopping_days = '3' WHERE id = 1");
    await db.runAsync('INSERT INTO shopping_tick (food_id) VALUES (2), (4)');
    await db.execAsync(MIGRATIONS[21]);
    const { pending, bought } = await list(db);
    expect(pending.map((t) => [t.name, t.grams])).toEqual([
      ['Arroz', 200],
      ['Creatina', 5],
    ]);
    // Friday's salmon was ticked but its day was not chosen: it was not in the list.
    expect(bought.map((t) => [t.name, t.grams])).toEqual([['Pollo', 200]]);
    expect(await count(db, 'shopping_item')).toBe(3);
  });
});

describe('«Preparar la compra»', () => {
  it('adds up the week of the plans, one row per food', async () => {
    const db = await seeded();
    const items = (await listDietItems(db)).filter((i) => i.planId === null);
    const { review, pending } = await list(db);
    expect(pending).toEqual([]);
    expect(review.length).toBe(new Set(items.map((i) => i.foodId)).size);
    for (const row of review) {
      const grams = items.filter((i) => i.foodId === row.foodId).reduce((sum, i) => sum + i.grams, 0);
      expect(row.grams).toBeCloseTo(grams, 1);
      expect(row.checked).toBe(true);
    }
    // In the order of the catalog, which sorts in SQL.
    const catalog = (await listFoods(db)).map((f) => f.name);
    expect(review.map((r) => r.name)).toEqual(catalog.filter((name) => review.some((r) => r.name === name)));
  });

  it('only counts the days chosen, and remembers them', async () => {
    const db = await seeded();
    const monday = (await listDietItems(db)).filter((i) => i.planId === null && i.weekday === 1);
    await setShoppingDays(db, [1]);
    const { days, review } = await list(db);
    expect(days).toEqual([1]);
    expect(review.length).toBe(new Set(monday.map((i) => i.foodId)).size);
    expect(review.reduce((sum, r) => sum + r.grams, 0)).toBeCloseTo(monday.reduce((sum, i) => sum + i.grams, 0), 0);

    await setShoppingDays(db, []);
    expect((await list(db)).review).toEqual([]);
    await setShoppingDays(db, [7, 2, 2]);
    expect((await list(db)).days).toEqual([2, 7]);
  });

  it('does not buy for the plans of a day, and keeps a food deleted from the catalog while a plan has it', async () => {
    const db = await seeded();
    const before = (await list(db)).review;
    const out = planSource(await createDietPlan(db, 'Comida fuera', weekdaySource(3)));
    await addDietItem(db, out, 'cena', before[0].foodId, 5000);
    await archiveFood(db, before[1].foodId);
    const after = await list(db);
    expect(after.review).toEqual(before);
    expect(after.foods.some((f) => f.id === before[1].foodId)).toBe(true);
  });

  it('passes what is ticked to the list and leaves the rest at home, and remembers it', async () => {
    const db = await seeded();
    const { review } = await list(db);
    const [rice, second, third] = review;
    await applyShoppingReview(db, review.map((r) => ({ foodId: r.foodId, checked: r.foodId !== rice.foodId })), 1000);
    let now = await list(db);
    expect(now.pending.length).toBe(review.length - 1);
    expect(now.pending.some((t) => t.foodId === rice.foodId)).toBe(false);
    expect(now.pending.find((t) => t.foodId === second.foodId)!.grams).toBe(second.grams);
    expect(now.review.filter((r) => !r.checked).map((r) => r.foodId)).toEqual([rice.foodId]);

    // A week later: what was bought comes back with the same review, and the rice stays out.
    const tile = now.pending.find((t) => t.foodId === third.foodId)!;
    await setShoppingState(db, tile.id, 'bought', 2000);
    now = await list(db);
    expect(now.bought.map((t) => t.foodId)).toEqual([third.foodId]);
    expect(now.review.find((r) => r.foodId === third.foodId)!.checked).toBe(true);
    await applyShoppingReview(db, now.review.map((r) => ({ foodId: r.foodId, checked: r.checked })), 3000);
    now = await list(db);
    expect(now.bought).toEqual([]);
    expect(now.pending.length).toBe(review.length - 1);
    expect(await count(db, 'shopping_item')).toBe(review.length);

    // The day it runs out, it is ticked again.
    await applyShoppingReview(db, [{ foodId: rice.foodId, checked: true }], 4000);
    expect((await list(db)).pending.length).toBe(review.length);
  });

  it('does not touch what the list has of its own', async () => {
    const db = await seeded();
    const { review } = await list(db);
    await addWrittenToList(db, 'Papel de cocina', 1);
    await applyShoppingReview(db, review.slice(0, 2).map((r) => ({ foodId: r.foodId, checked: false })), 2);
    expect((await list(db)).pending.map((t) => t.name)).toEqual(['Papel de cocina']);
  });
});

describe('the list', () => {
  it('takes a food once, with what the plan asks of it, and things written by hand', async () => {
    const db = await seeded();
    const { review, foods } = await list(db);
    const planned = review[0];
    const loose = foods.find((f) => !review.some((r) => r.foodId === f.id));
    await addFoodToList(db, planned.foodId, 1);
    await addFoodToList(db, planned.foodId, 2);
    await addWrittenToList(db, 'Pilas', 3);
    const { pending } = await list(db);
    expect(pending.map((t) => [t.name, t.grams])).toEqual(
      [
        [planned.name, planned.grams],
        ['Pilas', null],
      ].sort((a, b) => String(a[0]).localeCompare(String(b[0]), 'es')),
    );
    expect(await count(db, 'shopping_item')).toBe(2);
    if (loose) {
      await addFoodToList(db, loose.id, 4);
      expect((await list(db)).pending.find((t) => t.foodId === loose.id)!.grams).toBeNull();
    }
  });

  it('buys and gives back, the last bought first', async () => {
    const db = await seeded();
    await addWrittenToList(db, 'Pilas', 1);
    await addWrittenToList(db, 'Bombillas', 2);
    const [bulbs, batteries] = (await list(db)).pending;
    await setShoppingState(db, batteries.id, 'bought', 10);
    await setShoppingState(db, bulbs.id, 'bought', 20);
    let now = await list(db);
    expect(now.pending).toEqual([]);
    expect(now.bought.map((t) => t.name)).toEqual(['Bombillas', 'Pilas']);
    await setShoppingState(db, batteries.id, 'pending', 30);
    now = await list(db);
    expect(now.pending.map((t) => t.name)).toEqual(['Pilas']);
    expect(now.bought.map((t) => t.name)).toEqual(['Bombillas']);
  });

  it('removes without buying: a food of the plan stays at home, the rest is forgotten; and undoes it', async () => {
    const db = await seeded();
    const { review } = await list(db);
    await addFoodToList(db, review[0].foodId, 1);
    await addWrittenToList(db, 'Pilas', 2);
    const tiles = (await list(db)).pending;
    const food = tiles.find((t) => t.foodId !== null)!;
    const written = tiles.find((t) => t.foodId === null)!;

    const removedFood = await removeFromList(db, food.id, 5);
    const removedWritten = await removeFromList(db, written.id, 5);
    let now = await list(db);
    expect(now.pending).toEqual([]);
    expect(await count(db, 'shopping_item')).toBe(1);
    expect(now.review.find((r) => r.foodId === food.foodId)!.checked).toBe(false);
    expect(await removeFromList(db, 987_654, 5)).toBeNull();

    await restoreToList(db, removedFood!);
    await restoreToList(db, removedWritten!);
    now = await list(db);
    expect(now.pending.map((t) => t.id).sort()).toEqual([food.id, written.id].sort());
    expect(now.review.find((r) => r.foodId === food.foodId)!.checked).toBe(true);
  });

  it('forgets what is taken away from «Comprado», a food of the plan too: next time it is asked for again', async () => {
    const db = await seeded();
    const { review } = await list(db);
    await addFoodToList(db, review[0].foodId, 1);
    const [tile] = (await list(db)).pending;
    await setShoppingState(db, tile.id, 'bought', 2);
    const removed = await removeFromList(db, tile.id, 3);
    let now = await list(db);
    expect(now.bought).toEqual([]);
    expect(await count(db, 'shopping_item')).toBe(0);
    expect(now.review[0].checked).toBe(true);

    await restoreToList(db, removed!);
    now = await list(db);
    expect(now.bought.map((t) => t.id)).toEqual([tile.id]);
  });
});

describe('the shopping list in a backup', () => {
  async function filled(): Promise<Db> {
    const db = await seeded();
    const { review } = await list(db);
    await setShoppingDays(db, [1, 4, 6]);
    await applyShoppingReview(db, review.slice(0, 4).map((r, i) => ({ foodId: r.foodId, checked: i !== 0 })), 1);
    await addWrittenToList(db, 'Pilas', 2);
    await setShoppingState(db, (await list(db)).pending[0].id, 'bought', 3);
    return db;
  }
  const shown = async (db: Db) => {
    const { days, pending, bought, review } = await list(db);
    return { days, pending, bought, review };
  };

  it('round-trips the days and the list', async () => {
    const source = await filled();
    const target = await seeded();
    await addWrittenToList(target, 'Otra cosa', 1);
    await restoreBackup(target, parseBackup(JSON.stringify(await exportBackup(source, NOW))));
    expect(await shown(target)).toEqual(await shown(source));
    expect((await shown(target)).bought).toHaveLength(1);
  });

  it('restores a copy of before the list was the user\'s: empty without ticks, as it was shown with them', async () => {
    const source = await seeded();
    await setShoppingDays(source, [1, 2]);
    const backup = await exportBackup(source, NOW);
    const old = backup as unknown as { schemaVersion: number; tables: Record<string, unknown[]> };
    old.schemaVersion = 21;
    delete old.tables.shopping_item;

    const target = await filled();
    old.tables.shopping_tick = [];
    await restoreBackup(target, parseBackup(JSON.stringify(old)));
    let restored = await list(target);
    expect(restored.days).toEqual([1, 2]);
    expect([...restored.pending, ...restored.bought]).toEqual([]);

    const ticked = restored.review[0];
    old.tables.shopping_tick = [{ food_id: ticked.foodId }];
    await restoreBackup(target, parseBackup(JSON.stringify(old)));
    restored = await list(target);
    expect(restored.bought.map((t) => t.foodId)).toEqual([ticked.foodId]);
    expect(restored.pending.map((t) => t.foodId)).toEqual(restored.review.slice(1).map((r) => r.foodId));
    expect(restored.pending.map((t) => t.grams)).toEqual(restored.review.slice(1).map((r) => r.grams));
  });

  it('restores a copy older than any list: every day, nothing in it', async () => {
    const source = await seeded();
    const backup = await exportBackup(source, NOW);
    const old = backup as unknown as { schemaVersion: number; tables: Record<string, Record<string, unknown>[]> };
    old.schemaVersion = 19;
    delete old.tables.shopping_item;
    old.tables.settings = old.tables.settings.map(({ shopping_days: _, ...row }) => row);

    const target = await filled();
    await restoreBackup(target, parseBackup(JSON.stringify(old)));
    const restored = await list(target);
    expect(restored.days).toEqual(WEEK);
    expect(await count(target, 'shopping_item')).toBe(0);
  });

  it('wipes the list with the rest', async () => {
    const db = await filled();
    expect(await count(db, 'shopping_item')).toBeGreaterThan(0);
    await wipeAllData(db);
    expect(await count(db, 'shopping_item')).toBe(0);
  });
});
