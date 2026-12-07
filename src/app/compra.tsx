import * as Haptics from 'expo-haptics';
import { Stack, useRouter, type Href } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Keyboard, Share, View } from 'react-native';
import { showActions, showSnackbar } from '@/components/Dialog';
import { SearchField } from '@/components/SearchField';
import { ShoppingDisc, ShoppingGrid, useShoppingColumns } from '@/components/Shopping';
import { AppText, Button, EmptyState, HeaderButton, Icon, ListGroup, ListRow, Loading, RowIcon, ROW_ICON_INSET, Screen, Section } from '@/components/ui';
import { hintsSeen, markHintSeen } from '@/db/repositories/hints';
import { addFoodToList, addWrittenToList, loadShopping, removeFromList, restoreToList, setShoppingState } from '@/db/repositories/shopping';
import {
  planGrams,
  resolveWritten,
  SHOPPING_NAME_MAX,
  shoppingAmountText,
  shoppingDaysLabel,
  shoppingLabel,
  shoppingList,
  shoppingSuggestions,
  shoppingText,
  type ShoppingTarget,
  type ShoppingTile,
} from '@/domain/shopping';
import { useDb, useLoader } from '@/hooks/data';
import { colors, spacing } from '@/theme';

/** Between two tiles bought: the grid closes up under the finger, and a double tap would buy the next one. */
const TAP_GUARD_MS = 400;

/**
 * «Lista de la compra» (PLAN.md §5), from Dieta. Since 1.8.4 it is the user's: what they write in the
 * box or bring from «Preparar la compra», as a grid of tiles; a tap buys one, and what is bought
 * waits below to be given back.
 */
export default function ShoppingScreen() {
  const db = useDb();
  const router = useRouter();
  const { data, reload } = useLoader(async (db) => ({ ...(await loadShopping(db)), hint: !(await hintsSeen(db)).has('shopping-hold') }));
  const [query, setQuery] = useState('');
  // What the box just did («Pilas, en la lista»): said under it, where the keyboard does not cover it.
  const [notice, setNotice] = useState<string | null>(null);
  const [allBought, setAllBought] = useState(false);
  const lastTap = useRef(0);
  const columns = useShoppingColumns();
  useEffect(() => {
    if (notice === null) return;
    const timer = setTimeout(() => setNotice(null), 4000);
    return () => clearTimeout(timer);
  }, [notice]);

  const list = data ? shoppingList(data.entries, data.items, data.days) : { pending: [], bought: [] };

  const share = async () => {
    if (!data) return;
    const message = shoppingText(list.pending);
    if (message === null) {
      showSnackbar(list.bought.length > 0 ? 'No queda nada por comprar' : 'La lista está vacía');
      return;
    }
    // The system's own sheet, as text: dismissing it is not an error.
    await Share.share({ message }).catch(() => undefined);
  };

  // The button is there from the first frame: a header that changes on loading shows on iOS (1.6.3).
  const header = <Stack.Screen options={{ headerRight: () => <HeaderButton icon="share-variant" label="Compartir lista" onPress={share} /> }} />;
  if (!data) {
    return (
      <>
        {header}
        <Loading />
      </>
    );
  }

  const add = async (target: ShoppingTarget, name: string) => {
    const now = Date.now();
    if (target.kind === 'food') await addFoodToList(db, target.foodId, now);
    else if (target.kind === 'entry') await setShoppingState(db, target.id, 'pending', now);
    else await addWrittenToList(db, target.name, now);
    Haptics.selectionAsync();
    setQuery('');
    setNotice(`${name}, en la lista`);
    await reload();
  };

  const submit = () => {
    const written = resolveWritten(query, data.entries, data.foods);
    // The key on an empty box closes the keyboard: it stays up after each thing added, and an iPhone has no Back.
    if (!written) return Keyboard.dismiss();
    if (!written.listed) return void add(written.target, written.name);
    setQuery('');
    setNotice(`${written.name} ya estaba en la lista`);
  };

  const move = async (tile: ShoppingTile, state: 'pending' | 'bought') => {
    const now = Date.now();
    if (now - lastTap.current < TAP_GUARD_MS) return;
    lastTap.current = now;
    await setShoppingState(db, tile.id, state, now);
    await reload();
  };

  const remove = async (tile: ShoppingTile) => {
    const row = await removeFromList(db, tile.id, Date.now());
    await reload();
    if (!row) return;
    showSnackbar(`${tile.name}, fuera de la lista`, {
      label: 'Deshacer',
      onPress: async () => {
        await restoreToList(db, row);
        await reload();
      },
    });
  };

  const offerRemoval = (tile: ShoppingTile, bought: boolean) => {
    if (data.hint) void markHintSeen(db, 'shopping-hold').then(reload);
    showActions([{ text: bought ? 'Quitar de Comprado' : 'Quitar de la lista', icon: 'close', onPress: () => remove(tile) }], tile.name);
  };

  const suggestions = shoppingSuggestions(query, data.entries, data.foods, planGrams(data.items, data.days));
  const boughtLimit = columns * 3;
  const bought = allBought ? list.bought : list.bought.slice(0, boughtLimit);

  // Above the scroll (1.8.7): the list moves under the box, which is always at hand.
  const box = (
    <View style={{ gap: spacing.sm }}>
      <SearchField
        value={query}
        onChangeText={(text) => {
          setQuery(text);
          setNotice(null);
        }}
        placeholder="Añadir a la lista"
        icon="plus"
        onSubmit={submit}
        maxLength={SHOPPING_NAME_MAX}
      />
      {notice !== null ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingHorizontal: spacing.xs }} accessibilityLiveRegion="polite">
          <Icon name="check" size={16} color={colors.primary} />
          <AppText variant="caption" numberOfLines={1} style={{ flex: 1 }}>
            {notice}
          </AppText>
        </View>
      ) : null}
    </View>
  );

  return (
    <Screen top={box} scrollKey={query}>
      {header}
      {suggestions.length > 0 ? (
        <ListGroup inset={ROW_ICON_INSET}>
          {suggestions.map((s) => (
            <ListRow
              key={s.key}
              left={<ShoppingDisc name={s.name} muted={s.listed} />}
              title={s.target.kind === 'new' ? `Añadir «${s.name}»` : s.name}
              subtitle={[s.note, s.grams === null ? null : shoppingAmountText(s.grams)].filter(Boolean).join(' · ') || undefined}
              right={<Icon name={s.listed ? 'check' : 'plus'} size={22} color={s.listed ? colors.disabledText : colors.primary} />}
              chevron={false}
              disabled={s.listed}
              onPress={() => add(s.target, s.name)}
            />
          ))}
        </ListGroup>
      ) : (
        <>
          <ListGroup>
            <ListRow
              left={<RowIcon name="clipboard-list-outline" />}
              title="Preparar la compra"
              subtitle={
                // Two lines: with the system's letter enlarged, or a few days by name, one cut it.
                <AppText variant="secondary" numberOfLines={2}>
                  {`Lo que pide tu plan · ${shoppingDaysLabel(data.days)}`}
                </AppText>
              }
              onPress={() => router.push('/compra/preparar' as Href)}
            />
          </ListGroup>

          {list.pending.length > 0 ? (
            <Section label={shoppingLabel(list.pending.length) ?? ''}>
              <ShoppingGrid tiles={list.pending} onPress={(tile) => move(tile, 'bought')} onLongPress={(tile) => offerRemoval(tile, false)} />
              {data.hint ? (
                <AppText variant="caption" style={{ paddingHorizontal: spacing.xs }}>
                  Toca algo cuando lo compres. Mantenlo pulsado para quitarlo sin comprarlo.
                </AppText>
              ) : null}
            </Section>
          ) : list.bought.length > 0 ? (
            <EmptyState icon="cart-check" title="Todo comprado" />
          ) : (
            <EmptyState icon="cart-outline" title="Nada que comprar" text="Escribe arriba lo que te falte, o prepara la compra con lo que pide tu plan." />
          )}

          {list.bought.length > 0 ? (
            <Section
              label="Comprado"
              right={
                list.bought.length > boughtLimit ? (
                  <Button kind="text" title={allBought ? 'Ver menos' : `Ver todo (${list.bought.length})`} onPress={() => setAllBought(!allBought)} />
                ) : undefined
              }>
              <ShoppingGrid tiles={bought} bought onPress={(tile) => move(tile, 'pending')} onLongPress={(tile) => offerRemoval(tile, true)} />
            </Section>
          ) : null}
        </>
      )}
    </Screen>
  );
}
