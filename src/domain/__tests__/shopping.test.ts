import {
  ALL_SHOPPING_DAYS,
  cleanShoppingName,
  parseShoppingDays,
  planGrams,
  resolveWritten,
  serializeShoppingDays,
  shoppingAmount,
  shoppingAmountText,
  shoppingDaysLabel,
  shoppingLabel,
  shoppingList,
  shoppingReview,
  shoppingSuggestions,
  shoppingText,
  type ShoppingEntry,
  type ShoppingFood,
  type ShoppingItem,
  type ShoppingState,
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

const FOODS: ShoppingFood[] = [
  { id: 1, name: 'Arroz' },
  { id: 2, name: 'Plátano' },
  { id: 3, name: 'Creatina' },
  { id: 4, name: 'Ávena' },
  { id: 5, name: 'Paella' },
  { id: 6, name: 'Pan de centeno' },
];

let nextId = 100;
const food = (foodId: number, state: ShoppingState, changedAt = 0): ShoppingEntry => ({
  id: nextId++,
  foodId,
  name: FOODS.find((f) => f.id === foodId)!.name,
  state,
  changedAt,
});
const written = (name: string, state: ShoppingState, changedAt = 0): ShoppingEntry => ({ id: nextId++, foodId: null, name, state, changedAt });

describe('planGrams', () => {
  it('adds up each food over the chosen days', () => {
    expect([...planGrams(PLAN, WEEK)]).toEqual([
      [1, 260],
      [2, 240],
      [3, 15],
      [4, 80],
    ]);
    expect([...planGrams(PLAN, [1])]).toEqual([
      [1, 160],
      [2, 120],
      [3, 5],
    ]);
    expect(planGrams(PLAN, []).size).toBe(0);
    expect(planGrams(PLAN, [7]).size).toBe(0);
  });

  it('leaves out the plans of a day, which belong to no weekday', () => {
    expect(planGrams(PLAN, WEEK).has(5)).toBe(false);
  });

  it('does not keep what adds up to nothing, nor the dust of adding decimals', () => {
    expect([...planGrams([item(1, 'Sal', 1, 0), item(2, 'Aceite', 1, 0.1), item(2, 'Aceite', 2, 0.2)], WEEK)]).toEqual([[2, 0.3]]);
  });
});

describe('shoppingList', () => {
  it('is what the user put in it: nothing comes from the plan on its own', () => {
    expect(shoppingList([], PLAN, WEEK)).toEqual({ pending: [], bought: [] });
  });

  it('gives a food of the plan its grams of the chosen days, and nothing to the rest', () => {
    const entries = [food(1, 'pending'), food(6, 'pending'), written('Papel de cocina', 'pending')];
    expect(shoppingList(entries, PLAN, WEEK).pending.map((t) => [t.name, t.grams])).toEqual([
      ['Arroz', 260],
      ['Pan de centeno', null],
      ['Papel de cocina', null],
    ]);
    expect(shoppingList(entries, PLAN, [3]).pending[0].grams).toBe(100);
    // A food whose days are not chosen stays in the list, without an amount.
    expect(shoppingList(entries, PLAN, [7]).pending[0]).toMatchObject({ name: 'Arroz', grams: null });
  });

  it('sorts what is left by name without accents or capitals', () => {
    const entries = ['zumo', 'Ñoquis', 'Ácido', 'atún', 'Nata'].map((name) => written(name, 'pending'));
    expect(shoppingList(entries, [], WEEK).pending.map((t) => t.name)).toEqual(['Ácido', 'atún', 'Nata', 'Ñoquis', 'zumo']);
  });

  it('puts what was bought apart, the last first', () => {
    const entries = [food(1, 'bought', 10), written('Pilas', 'bought', 30), food(2, 'bought', 20), food(3, 'pending'), food(4, 'home')];
    const { pending, bought } = shoppingList(entries, PLAN, WEEK);
    expect(pending.map((t) => t.name)).toEqual(['Creatina']);
    expect(bought.map((t) => t.name)).toEqual(['Pilas', 'Plátano', 'Arroz']);
    expect(bought[1].grams).toBe(240);
  });

  it('never shows what was left at home', () => {
    const { pending, bought } = shoppingList([food(1, 'home')], PLAN, WEEK);
    expect([...pending, ...bought]).toEqual([]);
  });
});

describe('shoppingReview', () => {
  it('asks for everything the plan has those days, by name', () => {
    expect(shoppingReview([], PLAN, WEEK)).toEqual([
      { foodId: 1, name: 'Arroz', grams: 260, checked: true },
      { foodId: 4, name: 'Ávena', grams: 80, checked: true },
      { foodId: 3, name: 'Creatina', grams: 15, checked: true },
      { foodId: 2, name: 'Plátano', grams: 240, checked: true },
    ]);
    expect(shoppingReview([], PLAN, [2]).map((r) => [r.name, r.grams])).toEqual([
      ['Ávena', 80],
      ['Creatina', 5],
      ['Plátano', 120],
    ]);
    expect(shoppingReview([], PLAN, [])).toEqual([]);
  });

  it('remembers what was left out the last time, and only that', () => {
    const entries = [food(1, 'home'), food(2, 'bought'), food(3, 'pending'), written('Arroz', 'pending')];
    expect(shoppingReview(entries, PLAN, WEEK).map((r) => [r.name, r.checked])).toEqual([
      ['Arroz', false],
      ['Ávena', true],
      ['Creatina', true],
      ['Plátano', true],
    ]);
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

  it('is one piece of text that does not break', () => {
    expect(shoppingAmountText(1260)).toBe('1,26 kg');
  });
});

describe('the words of the list', () => {
  it('counts what is left', () => {
    expect(shoppingLabel(4)).toBe('Quedan 4');
    expect(shoppingLabel(1)).toBe('Queda 1');
    expect(shoppingLabel(0)).toBeNull();
  });

  it('says the days the plan is bought for', () => {
    expect(shoppingDaysLabel(WEEK)).toBe('7 días');
    expect(shoppingDaysLabel([4, 1])).toBe('lunes y jueves');
    expect(shoppingDaysLabel([5])).toBe('viernes');
    expect(shoppingDaysLabel([])).toBe('ningún día');
  });
});

describe('shoppingText', () => {
  it('lists what is left, with its amount when it has one', () => {
    const { pending } = shoppingList([food(1, 'pending'), written('Papel de cocina', 'pending'), food(2, 'bought')], [...PLAN, item(1, 'Arroz', 4, 1140)], WEEK);
    expect(shoppingText(pending)).toBe(['Lista de la compra', '', '- Arroz: 1,4 kg', '- Papel de cocina'].join('\n'));
  });

  it('has nothing to send with nothing left', () => {
    expect(shoppingText([])).toBeNull();
  });
});

describe('cleanShoppingName', () => {
  it('keeps one tidy line with a capital first', () => {
    expect(cleanShoppingName('  papel   de cocina ')).toBe('Papel de cocina');
    expect(cleanShoppingName('ñoquis')).toBe('Ñoquis');
    expect(cleanShoppingName('   ')).toBe('');
    expect(cleanShoppingName('a'.repeat(60))).toHaveLength(40);
  });
});

describe('shoppingSuggestions', () => {
  const grams = planGrams(PLAN, WEEK);

  it('offers nothing until something is written', () => {
    expect(shoppingSuggestions('  ', [], FOODS, grams)).toEqual([]);
  });

  it('finds the foods by the start of a word, and offers the text as it is', () => {
    const found = shoppingSuggestions('pa', [], FOODS, grams);
    expect(found.map((s) => [s.name, s.note, s.target.kind])).toEqual([
      ['Paella', null, 'food'],
      ['Pan de centeno', null, 'food'],
      ['Pa', null, 'new'],
    ]);
  });

  it('says what the list knows of each: of the plan, bought before, already in it', () => {
    const entries = [food(2, 'pending'), written('Pilas', 'bought'), written('Papel de cocina', 'pending'), food(6, 'bought')];
    const found = shoppingSuggestions('p', entries, FOODS, grams);
    expect(found.map((s) => [s.name, s.note, s.listed])).toEqual([
      ['Pan de centeno', 'Comprado otras veces', false],
      ['Papel de cocina', 'En la lista', true],
      ['Pilas', 'Comprado otras veces', false],
      ['Plátano', 'En la lista', true],
      ['Paella', null, false],
      ['P', null, false],
    ]);
    expect(shoppingSuggestions('arr', [], FOODS, grams)[0]).toMatchObject({ name: 'Arroz', note: 'Del plan', grams: 260 });
  });

  it('does not offer the text when something is called just that, whatever its accents', () => {
    expect(shoppingSuggestions('platano', [], FOODS, grams).map((s) => s.target.kind)).toEqual(['food']);
    expect(shoppingSuggestions('PILAS', [written('Pilas', 'bought')], FOODS, grams).map((s) => s.target.kind)).toEqual(['entry']);
  });

  it('keeps to a few', () => {
    const many = Array.from({ length: 30 }, (_, i) => ({ id: 50 + i, name: `Pan ${i}` }));
    const found = shoppingSuggestions('pan', [], many, grams, 5);
    expect(found).toHaveLength(6);
    expect(found.at(-1)!.target).toEqual({ kind: 'new', name: 'Pan' });
  });
});

describe('resolveWritten', () => {
  it('is the food or the thing of that name, so the list never has two', () => {
    const pilas = written('Pilas', 'bought');
    expect(resolveWritten(' arroz ', [], FOODS)).toEqual({ target: { kind: 'food', foodId: 1 }, name: 'Arroz', listed: false });
    expect(resolveWritten('avena', [food(4, 'pending')], FOODS)).toMatchObject({ target: { kind: 'food', foodId: 4 }, listed: true });
    expect(resolveWritten('pilas', [pilas], FOODS)).toEqual({ target: { kind: 'entry', id: pilas.id }, name: 'Pilas', listed: false });
  });

  it('is something new otherwise, tidied', () => {
    expect(resolveWritten('papel  de cocina', [], FOODS)).toEqual({ target: { kind: 'new', name: 'Papel de cocina' }, name: 'Papel de cocina', listed: false });
    expect(resolveWritten('   ', [], FOODS)).toBeNull();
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
