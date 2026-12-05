import { Stack } from 'expo-router';
import { Share } from 'react-native';
import { showSnackbar } from '@/components/Dialog';
import { ShoppingRow } from '@/components/Diet';
import { Button, DayPicker, EmptyState, HeaderButton, ListGroup, Loading, Screen, Section } from '@/components/ui';
import { clearBought, loadShopping, restoreBought, setBought, setShoppingDays } from '@/db/repositories/shopping';
import { shoppingLabel, shoppingList, shoppingText } from '@/domain/shopping';
import type { IsoWeekday } from '@/domain/types';
import { useDb, useLoader } from '@/hooks/data';

/**
 * «Lista de la compra» (1.7.0, PLAN.md §5), from Dieta: what the plans of the chosen weekdays add up
 * to, to tick while shopping and to send as text. Nothing is written here but the days and the ticks.
 */
export default function ShoppingScreen() {
  const db = useDb();
  const { data, reload } = useLoader((db) => loadShopping(db));
  const rows = data ? shoppingList(data.items, data.days, data.bought) : [];

  const share = async () => {
    if (!data) return;
    const message = shoppingText(rows, data.days);
    if (message === null) {
      showSnackbar(rows.length > 0 ? 'No queda nada por comprar' : 'La lista está vacía');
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

  const setDays = async (days: IsoWeekday[]) => {
    await setShoppingDays(db, days);
    await reload();
  };

  const toggle = async (foodId: number, bought: boolean) => {
    await setBought(db, foodId, bought);
    await reload();
  };

  const untickAll = async () => {
    const cleared = await clearBought(db);
    await reload();
    showSnackbar('Lista desmarcada', {
      label: 'Deshacer',
      onPress: async () => {
        await restoreBought(db, cleared);
        await reload();
      },
    });
  };

  return (
    <Screen>
      {header}
      <Section label="Comprar para">
        <DayPicker value={data.days} onChange={setDays} />
      </Section>

      {rows.length === 0 ? (
        data.days.length === 0 ? (
          <EmptyState icon="cart-outline" title="Ningún día elegido" text="Toca los días para los que vas a comprar." />
        ) : (
          <EmptyState icon="cart-outline" title="Nada que comprar" text="Los días elegidos no tienen alimentos en el plan." />
        )
      ) : (
        <Section
          label={shoppingLabel(rows) ?? ''}
          // Always there, so the list does not move down under the finger with the first tick.
          right={<Button kind="text" title="Desmarcar todo" disabled={!rows.some((r) => r.bought)} onPress={untickAll} />}>
          <ListGroup inset={72}>
            {rows.map((row) => (
              <ShoppingRow key={row.foodId} row={row} onToggle={() => toggle(row.foodId, !row.bought)} />
            ))}
          </ListGroup>
        </Section>
      )}
    </Screen>
  );
}
