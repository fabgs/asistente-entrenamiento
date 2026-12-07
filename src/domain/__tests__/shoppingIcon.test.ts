import seed from '../../../data/seed/seed.json';
import { shoppingIcon, shoppingInitial } from '../shoppingIcon';

describe('shoppingIcon', () => {
  it('knows the foods the app comes with', () => {
    const names = (seed as { foods: { name: string }[] }).foods.map((f) => f.name);
    expect(names.length).toBeGreaterThan(20);
    expect(names.filter((name) => shoppingIcon(name) === null)).toEqual([]);
  });

  it('reads what the thing is from its first telling word', () => {
    expect(shoppingIcon('Leche de almendras')).toBe('dairy');
    expect(shoppingIcon('Crema de cacahuete')).toBe('nuts');
    expect(shoppingIcon('Pechuga de pollo')).toBe('poultry');
    expect(shoppingIcon('Atún lata')).toBe('fish');
    expect(shoppingIcon('Yogurt griego')).toBe('yogurt');
    expect(shoppingIcon('Queso fresco batido')).toBe('cheese');
    expect(shoppingIcon('Copos de avena')).toBe('cereal');
    expect(shoppingIcon('Té verde')).toBe('tea');
    expect(shoppingIcon('Papel de cocina')).toBe('paper');
    expect(shoppingIcon('Bolsas de basura')).toBe('trash');
  });

  it('takes plurals and accents', () => {
    expect(shoppingIcon('HUEVOS')).toBe('egg');
    expect(shoppingIcon('Macarrones')).toBe('pasta');
    expect(shoppingIcon('Champiñones')).toBe('mushroom');
    expect(shoppingIcon('Nueces')).toBe('nuts');
    expect(shoppingIcon('Piña')).toBe('pineapple');
    expect(shoppingIcon('Limón')).toBe('citrus');
    expect(shoppingIcon('Pañales')).toBe('baby');
  });

  it('does not take a word for the start of another', () => {
    expect(shoppingIcon('Pan integral')).toBe('bread');
    expect(shoppingIcon('Panceta')).toBe('meat');
    expect(shoppingIcon('Sal')).toBe('spice');
    expect(shoppingIcon('Salmón')).toBe('fish');
    expect(shoppingIcon('Salsa de soja')).toBe('sauce');
    expect(shoppingIcon('Col')).toBe('vegetable');
    expect(shoppingIcon('Colágeno')).toBe('supplement');
    expect(shoppingIcon('Pollo')).toBe('poultry');
    expect(shoppingIcon('Polos')).toBe('icecream');
  });

  it('lets a phrase win over its words', () => {
    expect(shoppingIcon('Patatas fritas')).toBe('fries');
    expect(shoppingIcon('Patatas')).toBe('vegetable');
    expect(shoppingIcon('Judías verdes')).toBe('vegetable');
    expect(shoppingIcon('Judías')).toBe('legume');
    expect(shoppingIcon('Frutos secos')).toBe('nuts');
    expect(shoppingIcon('Frutos rojos')).toBe('berries');
    expect(shoppingIcon('Tomate frito')).toBe('sauce');
    expect(shoppingIcon('Tomate')).toBe('vegetable');
    expect(shoppingIcon('Pasta de dientes')).toBe('teeth');
    expect(shoppingIcon('Omega 3')).toBe('supplement');
  });

  it('has no picture for what it does not know', () => {
    expect(shoppingIcon('Regalo de Marta')).toBeNull();
    expect(shoppingIcon('')).toBeNull();
    expect(shoppingIcon('Fritas')).toBeNull();
  });
});

describe('shoppingInitial', () => {
  it('is the first letter or figure, in capitals', () => {
    expect(shoppingInitial('regalo')).toBe('R');
    expect(shoppingInitial(' «ñora»')).toBe('Ñ');
    expect(shoppingInitial('3 en 1')).toBe('3');
    expect(shoppingInitial('—')).toBe('?');
  });
});
