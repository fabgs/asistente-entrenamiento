import { CARDIO_CATALOG } from '../cardioCatalog';
import { cardioSport } from '../cardioSport';

describe('cardioSport', () => {
  it('reads the sport from the name, without minding case or accents', () => {
    expect(cardioSport('Bici estática')).toBe('bike');
    expect(cardioSport('BICICLETA')).toBe('bike');
    expect(cardioSport('Ciclismo de carretera')).toBe('bike');
    expect(cardioSport('Spinning')).toBe('bike');
    expect(cardioSport('Natación')).toBe('swim');
    expect(cardioSport('Remo ergómetro')).toBe('row');
    expect(cardioSport('Correr')).toBe('run');
    expect(cardioSport('Senderismo')).toBe('hike');
    expect(cardioSport('Ruta por la montaña')).toBe('hike');
    expect(cardioSport('Caminar')).toBe('walk');
    expect(cardioSport('Descanso / Caminar')).toBe('walk');
  });

  it('a word must start with the clue', () => {
    expect(cardioSport('Paso extremo')).toBeNull();
    expect(cardioSport('Elíptica')).toBeNull();
    expect(cardioSport('Escaladora')).toBe('stairs');
    expect(cardioSport('Skipping')).toBeNull();
  });

  it('gives a sport to every activity of the catalog but the elliptical (1.8.6)', () => {
    const without = CARDIO_CATALOG.filter((p) => p.tracking !== 'sprint' && cardioSport(p.name) === null).map((p) => p.name);
    expect(without).toEqual(['Elíptica']);
    const sports = Object.fromEntries(CARDIO_CATALOG.map((p) => [p.name, cardioSport(p.name)]));
    expect(sports).toMatchObject({
      'Correr por montaña': 'run',
      'Marcha nórdica': 'nordic',
      'Bici de montaña': 'bike',
      Patinar: 'skate',
      'Air bike': 'bike',
      'Caminar en cinta': 'walk',
      'Remo en máquina': 'row',
      HIIT: 'hiit',
      Comba: 'rope',
      Burpees: 'hiit',
      'Saltos de tijera': 'hiit',
      'Saco de boxeo': 'box',
      'Boxeo de sombra': 'box',
      Nadar: 'swim',
      Fútbol: 'soccer',
      Baloncesto: 'basket',
      Pádel: 'racket',
      Tenis: 'tennis',
      Escalada: 'climb',
      'Artes marciales': 'martial',
      Baile: 'dance',
      Yoga: 'yoga',
      Pilates: 'yoga',
      Movilidad: 'stretch',
      Estiramientos: 'stretch',
      Esquí: 'ski',
      Surf: 'surf',
      Piragüismo: 'kayak',
    });
  });

  it('the first sport in its order wins when the name says two', () => {
    expect(cardioSport('Andar en bici')).toBe('bike');
    expect(cardioSport('Correr y caminar')).toBe('run');
    expect(cardioSport('Esquí de montaña')).toBe('ski');
    expect(cardioSport('Paseo en kayak')).toBe('kayak');
    expect(cardioSport('Paddle surf')).toBe('surf');
    expect(cardioSport('Saltar a la comba')).toBe('rope');
    expect(cardioSport('Nordic walking')).toBe('nordic');
  });
});
