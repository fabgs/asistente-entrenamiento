import {
  ALL_SHOPPING_DAYS,
  parseShoppingDays,
  serializeShoppingDays,
  shoppingAmount,
  shoppingLabel,
  shoppingList,
  shoppingText,
  type ShoppingItem,
} from '../shopping';
import type { IsoWeekday } from '../types';

const WEEK: IsoWeekday[] = [1, 2, 3, 4, 5, 6, 7];
const item = (foodId: number, foodName: string, weekday: IsoWeekday | null, grams: number): ShoppingItem => ({ foodId, foodName, weekday, grams });

const PLAN: ShoppingItem[] = [
  item(1, 'Arroz', 1, 100),
  item(1, 'Arroz', 1, 60), // twice on Monday: lunch and dinner
  item(1, 'Arroz', 3, 100),
  item(2, 'Plátano', 1, 120),
  item(2, 'Plátano', 2, 120),
  item(3, 'Creatina', 1, 5),
  item(3, 'Creatina', 2, 5),
  item(3, 'Creatina', 3, 5),
  item(4, 'Ávena', 2, 80),
  item(5, 'Paella', null, 400), // of a plan of the user's
];

describe('shoppingList', () => {
  it('adds up each food over the chosen days, one row per food', () => {
    expect(shoppingList(PLAN, WEEK, new Set())).toEqual([
      { foodId: 1, name: 'Arroz', grams: 260, bought: false },
      { foodId: 4, name: 'Ávena', grams: 80, bought: false },
      { foodId: 3, name: 'Creatina', grams: 15, bought: false },
      { foodId: 2, name: 'Plátano', grams: 240, bought: false },
    ]);
  });

  it('only counts the chosen days', () => {
    expect(shoppingList(PLAN, [1], new Set())).toEqual([
      { foodId: 1, name: 'Arroz', grams: 160, bought: false },
      { foodId: 3, name: 'Creatina', grams: 5, bought: false },
      { foodId: 2, name: 'Plátano', grams: 120, bought: false },
    ]);
    expect(shoppingList(PLAN, [], new Set())).toEqual([]);
    expect(shoppingList(PLAN, [7], new Set())).toEqual([]);
  });

  it('leaves out the plans of a day, which belong to no weekday', () => {
    expect(shoppingList(PLAN, WEEK, new Set()).some((r) => r.foodId === 5)).toBe(false);
  });

  it('sorts by name without accents or capitals', () => {
    const rows = shoppingList([item(1, 'zumo', 1, 1), item(2, 'Ñoquis', 1, 1), item(3, 'Ácido', 1, 1), item(4, 'atún', 1, 1), item(5, 'Nata', 1, 1)], WEEK, new Set());
    expect(rows.map((r) => r.name)).toEqual(['Ácido', 'atún', 'Nata', 'Ñoquis', 'zumo']);
  });

  it('keeps a tick whatever the days or the amount, and forgets the ones of foods not in the list', () => {
    const bought = new Set([1, 99]);
    expect(shoppingList(PLAN, WEEK, bought).filter((r) => r.bought).map((r) => r.foodId)).toEqual([1]);
    expect(shoppingList(PLAN, [3], bought)).toEqual([
      { foodId: 1, name: 'Arroz', grams: 100, bought: true },
      { foodId: 3, name: 'Creatina', grams: 5, bought: false },
    ]);
  });

  it('does not show what adds up to nothing, nor the dust of adding decimals', () => {
    const rows = shoppingList([item(1, 'Sal', 1, 0), item(2, 'Aceite', 1, 0.1), item(2, 'Aceite', 2, 0.2)], WEEK, new Set());
    expect(rows).toEqual([{ foodId: 2, name: 'Aceite', grams: 0.3, bought: false }]);
  });
});

describe('shoppingAmount', () => {
  it('is in grams below a kilo and in kilos from there', () => {
    expect(shoppingAmount(840)).toEqual({ value: '840', unit: 'g' });
    expect(shoppingAmount(35)).toEqual({ value: '35', unit: 'g' });
    expect(shoppingAmount(17.5)).toEqual({ value: '17,5', unit: 'g' });
    expect(shoppingAmount(250.4)).toEqual({ value: '250', unit: 'g' });
    expect(shoppingAmount(1000)).toEqual({ value: '1', unit: 'kg' });
    expect(shoppingAmount(1260)).toEqual({ value: '1,26', unit: 'kg' });
    expect(shoppingAmount(1800)).toEqual({ value: '1,8', unit: 'kg' });
    expect(shoppingAmount(12_340)).toEqual({ value: '12,34', unit: 'kg' });
  });

  it('never says «1000 g»', () => {
    expect(shoppingAmount(999.4)).toEqual({ value: '999', unit: 'g' });
    expect(shoppingAmount(999.6)).toEqual({ value: '1', unit: 'kg' });
  });
});

describe('shoppingLabel', () => {
  const rows = shoppingList(PLAN, WEEK, new Set());

  it('counts what is left', () => {
    expect(shoppingLabel(rows)).toBe('Quedan 4');
    expect(shoppingLabel(shoppingList(PLAN, WEEK, new Set([1, 2, 3])))).toBe('Queda 1');
    expect(shoppingLabel(shoppingList(PLAN, WEEK, new Set([1, 2, 3, 4])))).toBe('Todo comprado');
    expect(shoppingLabel([])).toBeNull();
  });
});

describe('shoppingText', () => {
  it('lists what is left for the whole week', () => {
    expect(shoppingText(shoppingList(PLAN, WEEK, new Set([3])), WEEK)).toBe(
      ['Lista de la compra para 7 días', '', '- Arroz: 260 g', '- Ávena: 80 g', '- Plátano: 240 g'].join('\n'),
    );
  });

  it('names the days when they are not all', () => {
    expect(shoppingText(shoppingList(PLAN, [1, 3], new Set()), [3, 1])!.split('\n')[0]).toBe('Lista de la compra para lunes y miércoles');
    expect(shoppingText(shoppingList(PLAN, [1], new Set()), [1])!.split('\n')[0]).toBe('Lista de la compra para el lunes');
    expect(shoppingText(shoppingList(PLAN, [1, 2, 3], new Set()), [1, 2, 3])!.split('\n')[0]).toBe('Lista de la compra para lunes, martes y miércoles');
  });

  it('writes kilos as the list does', () => {
    expect(shoppingText(shoppingList([item(1, 'Pollo', 1, 1400)], WEEK, new Set()), WEEK)).toContain('- Pollo: 1,4 kg');
  });

  it('has nothing to send with everything bought or nothing in it', () => {
    expect(shoppingText(shoppingList(PLAN, WEEK, new Set([1, 2, 3, 4])), WEEK)).toBeNull();
    expect(shoppingText([], WEEK)).toBeNull();
  });
});

describe('the days as they are kept', () => {
  it('round-trips', () => {
    expect(ALL_SHOPPING_DAYS).toBe('1234567');
    expect(parseShoppingDays(ALL_SHOPPING_DAYS)).toEqual(WEEK);
    expect(parseShoppingDays('531')).toEqual([1, 3, 5]);
    expect(parseShoppingDays('')).toEqual([]);
    expect(serializeShoppingDays([5, 1, 3])).toBe('135');
    expect(serializeShoppingDays([])).toBe('');
  });

  it('ignores what is not a day', () => {
    expect(parseShoppingDays('0189x')).toEqual([1]);
    expect(parseShoppingDays(null)).toEqual([]);
  });
});
