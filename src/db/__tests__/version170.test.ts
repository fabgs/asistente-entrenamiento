import { planSource, weekdaySource } from '@/domain/diet';
import { shoppingList, shoppingText } from '@/domain/shopping';
import type { IsoWeekday } from '@/domain/types';
import type { Db } from '../db';
import { DEMO_SEED } from '../demoSeed';
import { exportBackup, parseBackup, restoreBackup, wipeAllData } from '../maintenance';
import { MIGRATIONS } from '../migrations';
import { addDietItem, archiveFood, createDietPlan, listDietItems, listFoods } from '../repositories/diet';
import { clearBought, loadShopping, restoreBought, setBought, setShoppingDays } from '../repositories/shopping';
import { importSeed } from '../seed';
import { createTestDb } from './testDb';

const NOW = new Date(2026, 11, 6, 7, 0);
const WEEK: IsoWeekday[] = [1, 2, 3, 4, 5, 6, 7];

async function seeded(): Promise<Db> {
  const db = await createTestDb();
  await importSeed(db, DEMO_SEED, NOW);
  return db;
}

const count = async (db: Db, table: string) => (await db.getFirstAsync<{ n: number }>(`SELECT COUNT(*) AS n FROM ${table}`))!.n;

/** The list as the screen works it out. */
async function list(db: Db) {
  const data = await loadShopping(db);
  return { ...data, rows: shoppingList(data.items, data.days, data.bought) };
}

describe('lista de la compra (1.7.0, migration 20)', () => {
  it('migrates a database of version 19: every day and nothing ticked', async () => {
    const db = await createTestDb({ upTo: 19 });
    await db.runAsync("INSERT INTO food (name, fat_per_100g, carbs_per_100g, protein_per_100g) VALUES ('Arroz', 1, 78, 7)");
    await db.runAsync("INSERT INTO diet_item (weekday, meal, food_id, grams) VALUES (3, 'comida', 1, 120)");
    await db.runAsync('INSERT INTO settings (id) VALUES (1)');
    await db.execAsync(MIGRATIONS[19]);
    const { days, bought, rows } = await list(db);
    expect(days).toEqual(WEEK);
    expect(bought.size).toBe(0);
    expect(rows).toEqual([{ foodId: 1, name: 'Arroz', grams: 120, bought: false }]);
  });

  it('adds up the week of the plans, one row per food', async () => {
    const db = await seeded();
    const items = (await listDietItems(db)).filter((i) => i.planId === null);
    const { rows } = await list(db);
    expect(rows.length).toBe(new Set(items.map((i) => i.foodId)).size);
    for (const row of rows) {
      const grams = items.filter((i) => i.foodId === row.foodId).reduce((sum, i) => sum + i.grams, 0);
      expect(row.grams).toBeCloseTo(grams, 1);
      expect(row.bought).toBe(false);
    }
    // In the order of the catalog, which sorts in SQL.
    const catalog = (await listFoods(db)).map((f) => f.name);
    expect(rows.map((r) => r.name)).toEqual(catalog.filter((name) => rows.some((r) => r.name === name)));
  });

  it('only counts the days chosen, and remembers them', async () => {
    const db = await seeded();
    const monday = (await listDietItems(db)).filter((i) => i.planId === null && i.weekday === 1);
    await setShoppingDays(db, [1]);
    const { days, rows } = await list(db);
    expect(days).toEqual([1]);
    expect(rows.length).toBe(new Set(monday.map((i) => i.foodId)).size);
    expect(rows.reduce((sum, r) => sum + r.grams, 0)).toBeCloseTo(monday.reduce((sum, i) => sum + i.grams, 0), 0);

    await setShoppingDays(db, []);
    expect((await list(db)).rows).toEqual([]);
    await setShoppingDays(db, [7, 2, 2]);
    expect((await list(db)).days).toEqual([2, 7]);
  });

  it('does not buy for the plans of a day', async () => {
    const db = await seeded();
    const before = (await list(db)).rows;
    const out = planSource(await createDietPlan(db, 'Comida fuera', weekdaySource(3)));
    await addDietItem(db, out, 'cena', before[0].foodId, 5000);
    expect((await list(db)).rows).toEqual(before);
  });

  it('keeps buying a food deleted from the catalog while a plan has it', async () => {
    const db = await seeded();
    const before = (await list(db)).rows;
    await archiveFood(db, before[0].foodId);
    expect((await list(db)).rows).toEqual(before);
  });

  it('ticks and unticks a food, whatever its days', async () => {
    const db = await seeded();
    const [first, second] = (await list(db)).rows;
    await setBought(db, first.foodId, true);
    await setBought(db, first.foodId, true);
    expect((await list(db)).rows.filter((r) => r.bought).map((r) => r.foodId)).toEqual([first.foodId]);
    expect(await count(db, 'shopping_tick')).toBe(1);

    // Another choice of days: what was bought is still bought.
    await setShoppingDays(db, [1, 2]);
    expect((await list(db)).rows.find((r) => r.foodId === first.foodId)?.bought ?? true).toBe(true);
    await setShoppingDays(db, WEEK);

    await setBought(db, second.foodId, true);
    await setBought(db, first.foodId, false);
    expect((await list(db)).rows.filter((r) => r.bought).map((r) => r.foodId)).toEqual([second.foodId]);
  });

  it('unticks everything and gives it back', async () => {
    const db = await seeded();
    const rows = (await list(db)).rows;
    for (const row of rows.slice(0, 3)) await setBought(db, row.foodId, true);
    const cleared = await clearBought(db);
    expect([...cleared].sort((a, b) => a - b)).toEqual(rows.slice(0, 3).map((r) => r.foodId).sort((a, b) => a - b));
    expect((await list(db)).bought.size).toBe(0);
    expect(shoppingText((await list(db)).rows, WEEK)!.split('\n').length).toBe(rows.length + 2);

    await restoreBought(db, [...cleared, 987_654]);
    expect((await list(db)).bought).toEqual(new Set(cleared));
    expect(await clearBought(db)).toHaveLength(3);
    expect(await clearBought(db)).toEqual([]);
  });
});

describe('the shopping list in a backup', () => {
  it('round-trips the days and the ticks', async () => {
    const source = await seeded();
    const rows = (await list(source)).rows;
    await setShoppingDays(source, [1, 4, 6]);
    await setBought(source, rows[1].foodId, true);
    await setBought(source, rows[2].foodId, true);

    const target = await seeded();
    await setBought(target, rows[0].foodId, true);
    await restoreBackup(target, parseBackup(JSON.stringify(await exportBackup(source, NOW))));
    const restored = await list(target);
    expect(restored.days).toEqual([1, 4, 6]);
    expect(restored.bought).toEqual(new Set([rows[1].foodId, rows[2].foodId]));
    expect(restored.rows).toEqual((await list(source)).rows);
  });

  it('restores a copy older than the list: every day, nothing ticked', async () => {
    const source = await seeded();
    const backup = await exportBackup(source, NOW);
    // As a copy of version 19 was.
    backup.schemaVersion = 19;
    delete backup.tables.shopping_tick;
    backup.tables.settings = backup.tables.settings!.map(({ shopping_days: _, ...row }) => row);

    const target = await seeded();
    await setShoppingDays(target, [2]);
    await setBought(target, (await list(target)).rows[0].foodId, true);
    await restoreBackup(target, parseBackup(JSON.stringify(backup)));
    const restored = await list(target);
    expect(restored.days).toEqual(WEEK);
    expect(restored.bought.size).toBe(0);
    expect(restored.rows).toEqual((await list(source)).rows);
  });

  it('wipes the ticks with the rest', async () => {
    const db = await seeded();
    await setBought(db, (await list(db)).rows[0].foodId, true);
    await wipeAllData(db);
    expect(await count(db, 'shopping_tick')).toBe(0);
  });
});
