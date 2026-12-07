import * as Haptics from 'expo-haptics';
import { useRef } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { shoppingAmountText, type ShoppingTile } from '@/domain/shopping';
import { shoppingIcon, shoppingInitial, type ShoppingIconKey } from '@/domain/shoppingIcon';
import { cardOutline, colors, radius, spacing } from '@/theme';
import { AppText, Icon, type IconName } from './ui';

const SHOPPING_ICON: Record<ShoppingIconKey, IconName> = {
  egg: 'egg-outline',
  dairy: 'cow',
  yogurt: 'cup-outline',
  cheese: 'cheese',
  poultry: 'food-drumstick-outline',
  meat: 'food-steak',
  sausage: 'sausage',
  fish: 'fish',
  bread: 'bread-slice-outline',
  pastry: 'food-croissant',
  rice: 'rice',
  pasta: 'pasta',
  cereal: 'barley',
  corn: 'corn',
  legume: 'seed-outline',
  vegetable: 'carrot',
  leaf: 'leaf',
  mushroom: 'mushroom-outline',
  chili: 'chili-mild-outline',
  fruit: 'food-apple-outline',
  citrus: 'fruit-citrus',
  berries: 'fruit-cherries',
  grapes: 'fruit-grapes-outline',
  pineapple: 'fruit-pineapple',
  melon: 'fruit-watermelon',
  nuts: 'peanut-outline',
  oil: 'bottle-tonic-outline',
  sauce: 'soy-sauce',
  spice: 'shaker-outline',
  sugar: 'spoon-sugar',
  honey: 'beehive-outline',
  supplement: 'pill',
  vegan: 'sprout-outline',
  sweets: 'candy-outline',
  cookie: 'cookie-outline',
  cake: 'cupcake',
  icecream: 'ice-cream',
  pizza: 'pizza',
  burger: 'hamburger',
  fries: 'french-fries',
  soup: 'pot-steam-outline',
  water: 'cup-water',
  soda: 'bottle-soda-outline',
  beer: 'beer-outline',
  wine: 'glass-wine',
  coffee: 'coffee-outline',
  tea: 'tea-outline',
  paper: 'paper-roll-outline',
  cleaning: 'spray-bottle',
  laundry: 'washing-machine',
  soap: 'hand-wash-outline',
  teeth: 'toothbrush',
  battery: 'battery',
  bulb: 'lightbulb-outline',
  trash: 'trash-can-outline',
  pet: 'paw',
  baby: 'baby-bottle-outline',
};

/** What a thing of the list looks like: the picture its name gives it, or its first letter. */
function Picture({ name, size, color }: { name: string; size: number; color: string }) {
  const key = shoppingIcon(name);
  if (key) return <Icon name={SHOPPING_ICON[key]} size={size} color={color} />;
  return (
    <AppText variant={size > 24 ? 'metric' : 'heading'} maxFontSizeMultiplier={1} style={{ color }}>
      {shoppingInitial(name)}
    </AppText>
  );
}

/** The same picture in the 40 dp circle of a row (what the box to add offers). */
export function ShoppingDisc({ name, muted = false }: { name: string; muted?: boolean }) {
  return (
    <View style={styles.disc}>
      <Picture name={name} size={24} color={muted ? colors.disabledText : colors.text} />
    </View>
  );
}

const GAP = spacing.sm;

/** Three tiles across; two with the system's letter enlarged, where three cut most names. */
export function useShoppingColumns(): number {
  return useWindowDimensions().fontScale > 1.15 ? 2 : 3;
}

/**
 * The list as a grid of tiles (1.8.4), each with its picture, its name and what the plan asks of
 * it. Tapping one buys it (or gives it back, in «Comprado»); holding it offers to take it away. For a
 * Screen: the width of a tile comes from the window less the screen's margins.
 */
export function ShoppingGrid({
  tiles,
  bought = false,
  onPress,
  onLongPress,
}: {
  tiles: readonly ShoppingTile[];
  bought?: boolean;
  onPress: (tile: ShoppingTile) => void;
  onLongPress: (tile: ShoppingTile) => void;
}) {
  const { width, fontScale } = useWindowDimensions();
  const columns = useShoppingColumns();
  const size = Math.floor((width - 2 * spacing.lg - (columns - 1) * GAP) / columns);
  // Room for a name of two lines and an amount, so every tile is as tall as the tallest.
  const height = Math.round(50 + 62 * fontScale);
  return (
    <View style={styles.grid}>
      {tiles.map((tile) => (
        <Tile key={tile.id} tile={tile} size={size} height={height} bought={bought} onPress={() => onPress(tile)} onLongPress={() => onLongPress(tile)} />
      ))}
    </View>
  );
}

function Tile({
  tile,
  size,
  height,
  bought,
  onPress,
  onLongPress,
}: {
  tile: ShoppingTile;
  size: number;
  height: number;
  bought: boolean;
  onPress: () => void;
  onLongPress: () => void;
}) {
  // As in a ListRow: what holding does runs when the finger lifts.
  const held = useRef(false);
  const amount = tile.grams === null ? null : shoppingAmountText(tile.grams);
  const color = bought ? colors.muted : colors.text;
  return (
    <Pressable
      onPress={() => {
        Haptics.selectionAsync();
        onPress();
      }}
      onLongPress={() => {
        held.current = true;
        Haptics.selectionAsync();
      }}
      onPressOut={() => {
        if (!held.current) return;
        held.current = false;
        onLongPress();
      }}
      android_ripple={{ color: colors.pressed }}
      accessibilityRole="button"
      accessibilityLabel={[tile.name, amount, bought ? 'comprado' : null].filter(Boolean).join(', ')}
      accessibilityHint={bought ? 'Lo devuelve a la lista. Mantén pulsado para quitarlo.' : 'Lo marca como comprado. Mantén pulsado para quitarlo.'}
      style={[styles.tile, bought ? styles.tileBought : styles.tilePending, { width: size, minHeight: height }]}>
      {bought ? (
        <View style={styles.mark}>
          <Icon name="check" size={16} color={colors.muted} />
        </View>
      ) : null}
      <View style={styles.picture}>
        <Picture name={tile.name} size={30} color={color} />
      </View>
      <AppText variant="label" numberOfLines={2} style={[styles.name, { color }]}>
        {tile.name}
      </AppText>
      {amount ? (
        <AppText variant="caption" tabular numberOfLines={1}>
          {amount}
        </AppText>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP },
  tile: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    padding: spacing.sm,
    borderRadius: radius.lg,
    overflow: 'hidden',
  },
  tilePending: { backgroundColor: colors.card, ...cardOutline },
  tileBought: { borderWidth: 1, borderColor: colors.border },
  picture: { height: 36, justifyContent: 'center', marginBottom: 2 },
  name: { textAlign: 'center' },
  mark: { position: 'absolute', top: spacing.sm, right: spacing.sm },
  disc: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.cardAlt, alignItems: 'center', justifyContent: 'center' },
});
