import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { showSnackbar } from '@/components/Dialog';
import { AddFoodRow, EatenRow, EatenTotals, GramsEditor } from '@/components/Diet';
import { Sheet } from '@/components/Sheet';
import { AppText, Button, EmptyState, ListGroup, ListRow, Loading, Screen, Section } from '@/components/ui';
import { dietLogOn, MEALS, removeLogged, restoreLogged, setLoggedGrams, type DietLogEntry } from '@/db/repositories/diet';
import { loadNutritionTargets } from '@/db/repositories/settings';
import { eatenDay, type Meal } from '@/domain/diet';
import { formatNumber, NBSP } from '@/domain/format';
import { targetMacros } from '@/domain/nutrition';
import { formatDayTitle } from '@/domain/progress';
import { localDateString } from '@/domain/schedule';
import { useDb, useLoader } from '@/hooks/data';
import { colors, spacing } from '@/theme';

const MEAL_LABEL = Object.fromEntries(MEALS.map((m) => [m.key, m.label])) as Record<Meal, string>;
const NO_TARGETS = { fat: 0, carbs: 0, protein: 0, kcal: 0 };

/**
 * A day as it was eaten (1.6.4, PLAN.md §5): the total against the targets of now and each meal with
 * what was ticked in it. It can be corrected: the grams of something, taking it away, or adding what
 * was not ticked that day. Never against its plan, which is not kept (see `eatenDay`).
 */
export default function EatenDayScreen() {
  const { fecha } = useLocalSearchParams<{ fecha: string }>();
  const db = useDb();
  const [entry, setEntry] = useState<DietLogEntry | null>(null);
  const [choosingMeal, setChoosingMeal] = useState(false);
  const { data, reload } = useLoader(async (db) => ({
    eaten: await dietLogOn(db, fecha),
    targets: await loadNutritionTargets(db, localDateString(new Date())),
  }));

  // The title is the date, known before anything loads: the header does not change (1.6.3).
  const header = <Stack.Screen options={{ title: formatDayTitle(fecha) }} />;
  if (!data) {
    return (
      <>
        {header}
        <Loading />
      </>
    );
  }

  const day = eatenDay(data.eaten);

  const saveGrams = async (grams: number) => {
    const target = entry;
    setEntry(null);
    if (!target) return;
    await setLoggedGrams(db, target.id, grams);
    await reload();
  };

  const remove = async (target: DietLogEntry) => {
    setEntry(null);
    const removed = await removeLogged(db, target.id);
    await reload();
    if (!removed) return;
    showSnackbar('Quitado de ese día', {
      label: 'Deshacer',
      onPress: async () => {
        await restoreLogged(db, removed);
        await reload();
      },
    });
  };

  const add = (meal: Meal) => {
    setChoosingMeal(false);
    router.push({ pathname: '/alimentos', params: { pickDate: fecha, pickMeal: meal } });
  };

  return (
    <Screen>
      {header}
      {day.meals.length === 0 ? (
        <EmptyState icon="silverware-clean" title="Nada marcado este día" text="Si comiste algo y no lo marcaste, puedes añadirlo ahora." />
      ) : (
        <View style={{ gap: spacing.sm }}>
          <EatenTotals eaten={day.total} planned={data.targets ? targetMacros(data.targets) : NO_TARGETS} against="de tu objetivo" />
          {data.targets ? <AppText variant="caption">Frente a tus objetivos de ahora.</AppText> : null}
        </View>
      )}

      {day.meals.map((meal) => (
        <Section key={meal.meal} label={MEAL_LABEL[meal.meal]} right={`${formatNumber(meal.macros.kcal, 0)}${NBSP}kcal`}>
          <ListGroup>
            {meal.entries.map((e) => (
              <EatenRow key={e.id} entry={e} onPress={() => setEntry(e)} />
            ))}
          </ListGroup>
        </Section>
      ))}

      <ListGroup>
        <AddFoodRow title="Añadir alimento" onPress={() => setChoosingMeal(true)} />
      </ListGroup>

      <Sheet
        visible={entry !== null}
        title={entry?.foodName ?? ''}
        onClose={() => setEntry(null)}
        action={entry ? <Button kind="danger" icon="minus-circle-outline" title="Quitar" onPress={() => remove(entry)} /> : null}>
        {entry ? <GramsEditor key={entry.id} item={entry} note="Solo cambia lo comido ese día." onSave={saveGrams} /> : null}
      </Sheet>

      <Sheet visible={choosingMeal} title="¿En qué comida?" onClose={() => setChoosingMeal(false)}>
        <ListGroup style={{ backgroundColor: colors.cardAlt }}>
          {MEALS.map((m) => (
            <ListRow key={m.key} title={m.label} onPress={() => add(m.key)} />
          ))}
        </ListGroup>
      </Sheet>
    </Screen>
  );
}
