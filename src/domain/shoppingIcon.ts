import { normalizeForSearch } from './format';

/**
 * The picture of a tile of the shopping list (1.8.4), from what its name says, as the cardio does
 * with its sport (cardioSport.ts). A name that says nothing known has none, and the tile shows its
 * first letter instead.
 */
export type ShoppingIconKey =
  | 'egg'
  | 'dairy'
  | 'yogurt'
  | 'cheese'
  | 'poultry'
  | 'meat'
  | 'sausage'
  | 'fish'
  | 'bread'
  | 'pastry'
  | 'rice'
  | 'pasta'
  | 'cereal'
  | 'corn'
  | 'legume'
  | 'vegetable'
  | 'leaf'
  | 'mushroom'
  | 'chili'
  | 'fruit'
  | 'citrus'
  | 'berries'
  | 'grapes'
  | 'pineapple'
  | 'melon'
  | 'nuts'
  | 'oil'
  | 'sauce'
  | 'spice'
  | 'sugar'
  | 'honey'
  | 'supplement'
  | 'vegan'
  | 'sweets'
  | 'cookie'
  | 'cake'
  | 'icecream'
  | 'pizza'
  | 'burger'
  | 'fries'
  | 'soup'
  | 'water'
  | 'soda'
  | 'beer'
  | 'wine'
  | 'coffee'
  | 'tea'
  | 'paper'
  | 'cleaning'
  | 'laundry'
  | 'soap'
  | 'teeth'
  | 'battery'
  | 'bulb'
  | 'trash'
  | 'pet'
  | 'baby';

/**
 * Words in the singular and without accents, as `normalizeForSearch` leaves them (ñ is n). A word of
 * the name matches whole or in the plural: «pan» is not «panceta», nor «sal» «salmón». Before a bar,
 * a phrase: those words in a row, anywhere in the name.
 */
const WORDS: Record<ShoppingIconKey, string> = {
  egg: 'huevo clara',
  dairy: 'leche nata mantequilla margarina lacteo',
  yogurt: 'yogur yogurt yogurth kefir skyr natilla flan cuajada batido',
  cheese: 'queso requeson mozzarella burgos parmesano',
  poultry: 'pollo pechuga pavo muslo contramuslo alita',
  meat: 'ternera carne filete lomo cerdo jamon bacon beicon panceta chuleta solomillo cordero conejo higado costilla entrecot ragu albondiga',
  sausage: 'salchicha chorizo fuet salchichon embutido longaniza morcilla mortadela',
  fish: 'pescado atun salmon merluza bacalao sardina caballa lubina dorada boqueron anchoa gamba langostino marisco mejillon calamar sepia pulpo trucha rape lenguado surimi bonito emperador',
  bread: 'pan tostada biscote bagel pita',
  pastry: 'croissant cruasan bollo bolleria napolitana donut',
  rice: 'arroz',
  pasta: 'pasta macarron espagueti spaghetti tallarin fideo lasana noqui noodle cuscus ravioli tortellini',
  cereal: 'avena cereal muesli granola harina trigo quinoa centeno copo salvado',
  corn: 'maiz palomita',
  legume: 'lenteja garbanzo alubia judia frijol haba guisante edamame legumbre',
  vegetable:
    'judias verdes|verdura zanahoria brocoli calabacin calabaza tomate cebolla ajo pimiento pepino berenjena coliflor patata boniato batata puerro apio remolacha esparrago alcachofa col repollo nabo rabano menestra hortaliza',
  leaf: 'ensalada lechuga espinaca rucula canonigo acelga kale brote albahaca perejil cilantro escarola endivia',
  mushroom: 'champinon seta hongo boletus',
  chili: 'guindilla chile jalapeno cayena',
  fruit: 'fruta manzana pera melocoton nectarina ciruela albaricoque mango kiwi platano banana aguacate papaya caqui higo granada compota',
  citrus: 'naranja limon mandarina pomelo lima clementina',
  berries: 'frutos rojos|cereza fresa arandano frambuesa mora grosella',
  grapes: 'uva pasa',
  pineapple: 'pina',
  melon: 'sandia melon',
  nuts: 'frutos secos|nuez nueces almendra cacahuete anacardo pistacho avellana pipa semilla chia lino sesamo',
  oil: 'aceite vinagre',
  sauce: 'tomate frito|salsa ketchup mayonesa mostaza pesto',
  spice: 'sal pimienta especia oregano canela comino pimenton curcuma curry',
  sugar: 'azucar edulcorante stevia sacarina',
  honey: 'miel sirope',
  supplement: 'omega 3|proteina whey creatina caseina colageno vitamina magnesio suplemento bcaa multivitaminico',
  vegan: 'tofu seitan tempeh heura soja',
  sweets: 'chocolate cacao caramelo chuche gominola bombon turron',
  cookie: 'galleta tortita barrita',
  cake: 'bizcocho tarta pastel magdalena muffin',
  icecream: 'helado polo',
  pizza: 'pizza',
  burger: 'hamburguesa',
  fries: 'patatas fritas|',
  soup: 'caldo sopa pure gazpacho salmorejo',
  water: 'agua',
  soda: 'refresco cola tonica gaseosa bebida isotonica zumo',
  beer: 'cerveza',
  wine: 'vino cava sidra',
  coffee: 'cafe capsula',
  tea: 'te infusion manzanilla tila rooibos',
  paper: 'papel servilleta',
  cleaning: 'limpiador lejia limpiacristales amoniaco desengrasante fregasuelos lavavajillas estropajo bayeta',
  laundry: 'detergente suavizante',
  soap: 'jabon gel champu desodorante',
  teeth: 'pasta de dientes|cepillo dentifrico',
  battery: 'pila',
  bulb: 'bombilla',
  trash: 'basura',
  pet: 'pienso perro gato',
  baby: 'panal toallita potito',
};

const KEYS = Object.keys(WORDS) as ShoppingIconKey[];
const PHRASES: [string, ShoppingIconKey][] = [];
const SINGLE = new Map<string, ShoppingIconKey>();
for (const key of KEYS) {
  const [phrase, rest] = WORDS[key].includes('|') ? WORDS[key].split('|') : ['', WORDS[key]];
  if (phrase) PHRASES.push([phrase, key]);
  for (const word of rest.split(' ').filter(Boolean)) if (!SINGLE.has(word)) SINGLE.set(word, key);
}

const singulars = (word: string): string[] => [
  word,
  ...(word.endsWith('es') ? [word.slice(0, -2)] : []),
  ...(word.endsWith('s') ? [word.slice(0, -1)] : []),
];

/**
 * A known phrase anywhere in the name wins («patatas fritas» over «patata»); otherwise its first
 * word that says something, which in Spanish is what the thing is: «Leche de almendras» is milk and
 * «Crema de cacahuete», with nothing known in «crema», is nuts.
 */
export function shoppingIcon(name: string): ShoppingIconKey | null {
  const words = normalizeForSearch(name)
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
  const text = ` ${words.join(' ')} `;
  for (const [phrase, key] of PHRASES) if (text.includes(` ${phrase} `)) return key;
  for (const word of words) {
    for (const form of singulars(word)) {
      const key = SINGLE.get(form);
      if (key) return key;
    }
  }
  return null;
}

/** What a tile without a picture shows: the first letter or figure of its name, in capitals. */
export function shoppingInitial(name: string): string {
  const first = [...name.trim()].find((c) => /[\p{L}\p{N}]/u.test(c));
  return first ? first.toUpperCase() : '?';
}
