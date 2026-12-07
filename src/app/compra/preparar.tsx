import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { showSnackbar } from '@/components/Dialog';
import { ShoppingRow } from '@/components/Diet';
import { AppText, BottomBar, Button, DayPicker, EmptyState, ListGroup, Loading, Screen, Section } from '@/components/ui';
import { applyShoppingReview, loadShopping, setShoppingDays } from '@/db/repositories/shopping';
import { shoppingReview } from '@/domain/shopping';
import type { IsoWeekday } from '@/domain/types';
import { useDb, useLoader } from '@/hooks/data';
import { spacing } from '@/theme';

/**
 * «Preparar la compra» (1.8.4, PLAN.md §5), from the list: what the plans of the chosen weekdays
 * add up to, each food ticked unless the last time it was left out. What stays ticked goes to the
 * list; nothing is written until then but the days.
 */
export default function PrepareShoppingScreen() {
  const db = useDb();
  const router = useRouter();
  const { data, reload } = useLoader((db) => loadShopping(db));
  // The ticks changed here, by food: the rest are as the list remembers them.
  const [changed, setChanged] = useState<Record<number, boolean>>({});
  // The second tap of a double tap would go back twice.
  const sent = useRef(false);
  if (!data) return <Loading />;

  const rows = shoppingReview(data.entries, data.items, data.days).map((row) => ({ ...row, checked: changed[row.foodId] ?? row.checked }));
  const count = rows.filter((row) => row.checked).length;

  const setDays = async (days: IsoWeekday[]) => {
    await setShoppingDays(db, days);
    await reload();
  };

  const pass = async () => {
    if (sent.current) return;
    sent.current = true;
    await applyShoppingReview(db, rows, Date.now());
    router.back();
    showSnackbar(count === 0 ? 'Nada del plan en la lista' : count === 1 ? '1 alimento en la lista' : `${count} alimentos en la lista`);
  };

  return (
    <Screen
      footer={
        rows.length > 0 ? (
          <BottomBar>
            <Button big title={count === 0 ? 'No me falta nada' : `Pasar ${count} a la lista`} onPress={pass} style={{ flex: 1 }} />
          </BottomBar>
        ) : undefined
      }>
      <Section label="Comprar para">
        <DayPicker value={data.days} onChange={setDays} />
      </Section>

      {rows.length === 0 ? (
        data.days.length === 0 ? (
          <EmptyState icon="clipboard-list-outline" title="Ningún día elegido" text="Toca los días para los que vas a comprar." />
        ) : (
          <EmptyState icon="clipboard-list-outline" title="Nada que comprar" text="Los días elegidos no tienen alimentos en el plan." />
        )
      ) : (
        <Section label="¿Qué te falta?" right={`${count} de ${rows.length}`}>
          <ListGroup inset={72}>
            {rows.map((row) => (
              <ShoppingRow key={row.foodId} row={row} onToggle={() => setChanged({ ...changed, [row.foodId]: !row.checked })} />
            ))}
          </ListGroup>
          <AppText variant="caption" style={{ paddingHorizontal: spacing.xs }}>
            Desmarca lo que ya tienes en casa: seguirá desmarcado la próxima vez.
          </AppText>
        </Section>
      )}
    </Screen>
  );
}
