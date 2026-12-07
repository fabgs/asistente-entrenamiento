import { router, useNavigation } from 'expo-router';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { showActions, showDialog, showPrompt, showSnackbar, type SheetAction } from '@/components/Dialog';
import { AddFoodRow, CopyDays, EatenTotals, ExtraRow, FoodRow, GramsEditor, itemMacros, MealTickHeader, PlanTotals, TickRow } from '@/components/Diet';
import { FormRow } from '@/components/FormRow';
import { Sheet } from '@/components/Sheet';
import {
  AddRow,
  AppText,
  Button,
  Chip,
  DayPicker,
  EmptyState,
  Icon,
  ListGroup,
  ListRow,
  Loading,
  ROW_ICON_INSET,
  RowIcon,
  Screen,
  Section,
  Segmented,
  SwitchRow,
  HeaderActions,
  IconButton,
  TextField,
  useBusy,
} from '@/components/ui';
import {
  copyDietDay,
  createDietPlan,
  deleteDietPlan,
  dietPlanNameTaken,
  eatenByDate,
  loadDietDay,
  MEALS,
  removeDietItem,
  removeEatenFood,
  renameDietPlan,
  restoreDietDays,
  restoreDietItem,
  restoreEatenFood,
  setDietDayOverrides,
  setEaten,
  setEatenGrams,
  updateDietItemGrams,
  updateEatenGrams,
  type DietItem,
  type DietLogEntry,
} from '@/db/repositories/diet';
import { hintsSeen, markHintSeen } from '@/db/repositories/hints';
import { loadNutritionTargets } from '@/db/repositories/settings';
import {
  belongsTo,
  dayPlan,
  dayProgress,
  eatenLine,
  keptMealsLine,
  mealSources,
  mealsLine,
  overridesOf,
  planSource,
  sameSource,
  sourceName,
  switchDayPlan,
  tickedMeals,
  weekdaySource,
  type DietSource,
  type Meal,
  type MealProgress,
} from '@/domain/diet';
import { formatNumber, NBSP } from '@/domain/format';
import { averageMacros, sumMacros } from '@/domain/nutrition';
import { dateOfWeekday, ISO_WEEKDAYS, isoWeekdayOf, localDateString, WEEKDAY_NAMES } from '@/domain/schedule';
import type { IsoWeekday } from '@/domain/types';
import { useDb, useLoader } from '@/hooks/data';
import { colors, spacing } from '@/theme';

/** «Hoy», what to eat today and what is ticked; «Planes», the plans it comes from. */
type Tab = 'today' | 'plans';
type TotalsView = 'day' | 'week';
/** «Cantidad de hoy» (1.5.4): a food of the plan in other grams today, or something eaten off the plan. */
type Amount = { kind: 'plan'; item: DietItem; grams: number; eaten: boolean } | { kind: 'extra'; entry: DietLogEntry } | null;

const PLAN_NAME_MAX = 30;
const MEAL_LABEL = Object.fromEntries(MEALS.map((m) => [m.key, m.label])) as Record<Meal, string>;

/**
 * Dieta (PLAN.md §5). «Hoy» is the day's list to tick as it is eaten, on the plan of its weekday
 * or on another one for today only («Cambiar»). «Planes» is where they are written: the seven
 * weekdays and the «planes de día» of the user's (1.5.1).
 */
export default function DietScreen() {
  const db = useDb();
  const navigation = useNavigation();
  const [tab, setTab] = useState<Tab>('today');
  // The plan on view in «Planes»: today's weekday until another is chosen.
  const [chosen, setChosen] = useState<DietSource | null>(null);
  const [view, setView] = useState<TotalsView>('day');
  const [item, setItem] = useState<DietItem | null>(null);
  const [sheet, setSheet] = useState<'copy' | 'swap' | 'new' | 'meal' | null>(null);
  const [amount, setAmount] = useState<Amount>(null);
  const { data, reload } = useLoader(async (db) => {
    const now = new Date();
    const date = localDateString(now);
    return {
      now,
      date,
      weekday: isoWeekdayOf(now),
      ...(await loadDietDay(db, date)),
      targets: await loadNutritionTargets(db, date),
      // What was ticked from Monday to today.
      week: await eatenByDate(db, localDateString(dateOfWeekday(now, 1, 0)), date),
      amountHint: !(await hintsSeen(db)).has('diet-amount'),
    };
  });

  // The ⋮ of the tab: its actions change with what is on view, the button does not.
  const openMenu = useRef<() => void>(() => undefined);
  useLayoutEffect(() => {
    navigation.setOptions({
      // The shopping list up here (1.8.1): at the end of the tab, nobody found it.
      headerRight: () => (
        <HeaderActions>
          {/* The cart alone (1.8.3): with its word (1.8.2) it crowded the title out of the centre on
              the iPhone, and the ⋮ has it with its name. */}
          <IconButton icon="cart-outline" label="Lista de la compra" onPress={() => router.push('/compra')} />
          <IconButton icon="dots-vertical" label="Más acciones" onPress={() => openMenu.current()} />
        </HeaderActions>
      ),
    });
  }, [navigation]);

  // A plan deleted while on view gives way to today's weekday.
  const selected: DietSource =
    chosen && data && (chosen.kind === 'weekday' || data.plans.some((p) => p.id === chosen.planId)) ? chosen : weekdaySource(data?.weekday ?? 1);
  const planNames = new Map((data?.plans ?? []).map((p) => [p.id, p.name]));
  const itemsOf = (source: DietSource) => (data?.items ?? []).filter((i) => belongsTo(i, source));
  const selectedItems = itemsOf(selected);
  const selectedName = sourceName(selected, planNames);
  /** «el martes», ««Comida fuera»»: the plan on view inside a sentence. */
  const selectedInText = selected.kind === 'weekday' ? `el ${selectedName.toLowerCase()}` : `«${selectedName}»`;

  const rename = async () => {
    if (selected.kind !== 'plan') return;
    const name = (await showPrompt('Nombre del plan', { value: selectedName, maxLength: PLAN_NAME_MAX }))?.trim();
    if (!name || name === selectedName) return;
    if (await dietPlanNameTaken(db, name, selected.planId)) {
      showSnackbar('Ya hay un plan con ese nombre');
      return;
    }
    await renameDietPlan(db, selected.planId, name);
    await reload();
  };

  const removePlan = () => {
    if (selected.kind !== 'plan' || !data) return;
    const { planId } = selected;
    showDialog(`¿Borrar «${selectedName}»?`, 'Se borra el plan con sus alimentos. Lo que marcaste otros días se queda.', [
      {
        text: 'Borrar',
        style: 'destructive',
        onPress: async () => {
          await deleteDietPlan(db, planId, data.date);
          setChosen(null);
          await reload();
        },
      },
      { text: 'Cancelar', style: 'cancel' },
    ]);
  };

  function menu() {
    const actions: SheetAction[] = [];
    if (tab === 'plans') {
      if (selected.kind === 'plan') actions.push({ text: 'Cambiar nombre', icon: 'pencil-outline', onPress: rename });
      // Copying an empty plan would only empty the others.
      if (selectedItems.length > 0) {
        actions.push({
          text: selected.kind === 'weekday' ? `Copiar ${selectedInText} a…` : 'Copiar a un día…',
          icon: 'content-copy',
          onPress: () => setSheet('copy'),
        });
      }
    }
    actions.push(
      { text: 'Lista de la compra', icon: 'cart-outline', onPress: () => router.push('/compra') },
      { text: 'Objetivos del día', icon: 'target', onPress: () => router.push('/objetivos') },
      { text: 'Catálogo de alimentos', icon: 'food-apple-outline', onPress: () => router.push('/alimentos') },
    );
    if (tab === 'plans' && selected.kind === 'plan') {
      actions.push({ text: 'Borrar plan', icon: 'trash-can-outline', destructive: true, onPress: removePlan });
    }
    showActions(actions);
  }
  useEffect(() => {
    openMenu.current = menu;
  });

  if (!data) return <Loading />;

  const { date, weekday } = data;
  const sources = mealSources(weekday, data.overrides);
  const progress = dayProgress(data.items, sources, data.eaten);
  const ticked = tickedMeals(data.eaten);
  const todayPlan = dayPlan(sources, ticked);
  const kcalOf = (source: DietSource) => `${formatNumber(sumMacros(itemsOf(source).map(itemMacros)).kcal, 0)}${NBSP}kcal`;

  const toggle = async (ids: number[], eaten: boolean) => {
    await setEaten(db, date, ids, eaten, Date.now());
    await reload();
  };

  /** «Cambiar»: today follows another plan; the meals with something ticked stay as they were eaten. */
  const changePlan = async (target: DietSource) => {
    setSheet(null);
    const before = data.overrides;
    const { sources: next, kept } = switchDayPlan(sources, ticked, target);
    // Nothing to change, nothing to undo: the plan the day is already on, or every meal has ticks.
    if (MEALS.every((m) => sameSource(next[m.key], sources[m.key]))) {
      if (kept.length > 0 && MEALS.every((m) => ticked.has(m.key))) showSnackbar('Todas las comidas de hoy tienen algo marcado: se quedan como están');
      return;
    }
    await setDietDayOverrides(db, date, overridesOf(weekday, next));
    await reload();
    showSnackbar([`Hoy: ${sourceName(target, planNames)}`, keptMealsLine(kept)].filter(Boolean).join('. '), {
      label: 'Deshacer',
      onPress: async () => {
        await setDietDayOverrides(db, date, before);
        await reload();
      },
    });
  };

  /** Held down in Hoy: its grams of today. Opening it once is enough to have learnt the gesture. */
  const openAmount = (target: DietItem, grams: number, eaten: boolean) => {
    setAmount({ kind: 'plan', item: target, grams, eaten });
    if (data.amountHint) markHintSeen(db, 'diet-amount');
  };

  const saveAmount = async (grams: number) => {
    const target = amount;
    setAmount(null);
    if (target?.kind === 'plan') await setEatenGrams(db, date, target.item.id, grams);
    else if (target?.kind === 'extra') await updateEatenGrams(db, target.entry.id, grams);
    await reload();
  };

  const removeExtra = async (entry: DietLogEntry) => {
    setAmount(null);
    const removed = await removeEatenFood(db, entry.id);
    await reload();
    if (!removed) return;
    showSnackbar('Quitado de hoy', {
      label: 'Deshacer',
      onPress: async () => {
        await restoreEatenFood(db, removed);
        await reload();
      },
    });
  };

  /** Something eaten today that is not in the plan: the catalog, and it goes to that meal of today only. */
  const addToday = (meal: Meal) => router.push({ pathname: '/alimentos', params: { pickDate: date, pickMeal: meal } });
  const hiddenMeals = MEALS.filter((m) => !progress.meals.some((shown) => shown.meal === m.key));
  const addElsewhere = () => (hiddenMeals.length === 1 ? addToday(hiddenMeals[0].key) : setSheet('meal'));

  const saveGrams = async (target: DietItem, grams: number) => {
    setItem(null);
    await updateDietItemGrams(db, target.id, grams, date);
    await reload();
  };

  const remove = async (target: DietItem) => {
    setItem(null);
    const removed = await removeDietItem(db, target.id, date);
    await reload();
    if (!removed) return;
    showSnackbar('Alimento quitado', {
      label: 'Deshacer',
      onPress: async () => {
        await restoreDietItem(db, removed);
        await reload();
      },
    });
  };

  const copy = async (to: IsoWeekday[]) => {
    setSheet(null);
    const replaced = await copyDietDay(db, selected, to, date);
    await reload();
    showSnackbar(selected.kind === 'weekday' ? `Plan del ${selectedName.toLowerCase()} copiado` : `«${selectedName}» copiado`, {
      label: 'Deshacer',
      onPress: async () => {
        await restoreDietDays(db, to, replaced);
        await reload();
      },
    });
  };

  /** A new plan of a day, empty or starting as the one on view; the error to show, if any. */
  const create = async (name: string, copyOnView: boolean): Promise<string | null> => {
    if (await dietPlanNameTaken(db, name)) return 'Ya hay un plan con ese nombre';
    const id = await createDietPlan(db, name, copyOnView ? selected : null);
    setSheet(null);
    setChosen(planSource(id));
    await reload();
    return null;
  };

  const pastDays = ISO_WEEKDAYS.filter((d) => d < weekday).map((d) => {
    const day = localDateString(dateOfWeekday(data.now, d, 0));
    return { day: d, date: day, eaten: data.week.get(day) };
  });

  return (
    <Screen>
      <Segmented<Tab>
        options={[
          { value: 'today', label: 'Hoy' },
          { value: 'plans', label: 'Planes' },
        ]}
        value={tab}
        onChange={setTab}
      />

      {tab === 'today' ? (
        <>
          <ListGroup>
            {/* The name first (a long one of the user's has two lines there); the count may take a second line with large type. */}
            <ListRow
              left={<RowIcon name="silverware-fork-knife" />}
              title={sourceName(todayPlan, planNames)}
              subtitle={<AppText variant="secondary">{`Plan de hoy · ${mealsLine(progress) ?? 'sin alimentos'}`}</AppText>}
              onPress={() => setSheet('swap')}
            />
          </ListGroup>

          {/* What to aim at, also before there is a plan (1.8.1): a new user looked for it here. */}
          {!data.targets ? (
            <ListGroup>
              <ListRow
                left={<RowIcon name="account-alert-outline" color={colors.warning} />}
                title="Completa tu perfil para ver objetivos"
                subtitle="Para calcular tus calorías"
                onPress={() => router.push('/perfil')}
              />
            </ListGroup>
          ) : progress.meals.length === 0 ? (
            <ListGroup>
              <ListRow
                left={<RowIcon name="target" />}
                title="Objetivos del día"
                right={`${formatNumber(data.targets.targetKcal, 0)}${NBSP}kcal`}
                onPress={() => router.push('/objetivos')}
              />
            </ListGroup>
          ) : null}

          {progress.meals.length === 0 ? (
            <EmptyState
              icon="silverware-clean"
              title="Hoy no hay nada en el plan"
              text="Añade alimentos en Planes o cambia el plan de hoy."
            />
          ) : (
            <View style={{ gap: spacing.sm }}>
              <EatenTotals eaten={progress.eaten} planned={progress.planned} />
              {data.amountHint && progress.meals.some((m) => m.items.length > 0) ? (
                <AppText variant="caption">Toca los gramos de un alimento para cambiar su cantidad solo hoy.</AppText>
              ) : null}
            </View>
          )}

          {progress.meals.map((meal) => (
            <TodayMeal
              key={meal.meal}
              meal={meal}
              // Said only when it is not the plan of the day: a meal eaten before changing it.
              from={sameSource(meal.source, todayPlan) ? null : sourceName(meal.source, planNames)}
              onToggle={toggle}
              onAmount={openAmount}
              onExtra={(entry) => setAmount({ kind: 'extra', entry })}
              onAdd={() => addToday(meal.meal)}
            />
          ))}

          {hiddenMeals.length > 0 ? (
            <ListGroup>
              <AddFoodRow title={progress.meals.length === 0 ? 'Añadir algo que has comido' : 'Añadir en otra comida'} onPress={addElsewhere} />
            </ListGroup>
          ) : null}

          {pastDays.length > 0 ? (
            <Section label="Esta semana">
              <ListGroup>
                {/* Each opens its day as it was eaten, to see it or correct it (1.6.4). */}
                {pastDays.map(({ day, date: past, eaten }) => (
                  <ListRow
                    key={day}
                    title={WEEKDAY_NAMES[day]}
                    right={
                      <AppText variant="secondary" tabular numberOfLines={1}>
                        {eaten ? eatenLine({ kcal: eaten.macros.kcal, meals: eaten.meals }) : 'Nada marcado'}
                      </AppText>
                    }
                    onPress={() => router.push(`/comido/${past}`)}
                  />
                ))}
              </ListGroup>
            </Section>
          ) : null}

          <ListGroup inset={ROW_ICON_INSET}>
            <ListRow left={<RowIcon name="cart-outline" />} title="Lista de la compra" onPress={() => router.push('/compra')} />
            <ListRow left={<RowIcon name="history" />} title="Días anteriores" onPress={() => router.push('/comido')} />
          </ListGroup>
        </>
      ) : (
        <>
          <View style={styles.plans}>
            <DayPicker
              multiple={false}
              value={selected.kind === 'weekday' ? [selected.weekday] : []}
              onChange={(days) => {
                if (days[0]) setChosen(weekdaySource(days[0]));
              }}
            />
            <View style={styles.chips}>
              {data.plans.map((plan) => (
                <Chip
                  key={plan.id}
                  label={plan.name}
                  selected={sameSource(selected, planSource(plan.id))}
                  onPress={() => setChosen(planSource(plan.id))}
                />
              ))}
              <Chip label="+ Plan de día" color={colors.muted} onPress={() => setSheet('new')} />
            </View>
          </View>

          <View style={styles.totals}>
            <Segmented<TotalsView>
              options={[
                { value: 'day', label: selected.kind === 'weekday' ? 'Día' : 'Plan' },
                { value: 'week', label: 'Media semanal' },
              ]}
              value={view}
              onChange={setView}
            />
            <PlanTotals
              totals={
                view === 'day'
                  ? sumMacros(selectedItems.map(itemMacros))
                  : averageMacros(ISO_WEEKDAYS.map((d) => sumMacros(itemsOf(weekdaySource(d)).map(itemMacros))))
              }
              targets={data.targets}
            />
            {!data.targets ? (
              <ListGroup>
                <ListRow
                  left={<RowIcon name="account-alert-outline" color={colors.warning} />}
                  title="Completa tu perfil para ver objetivos"
                  onPress={() => router.push('/perfil')}
                />
              </ListGroup>
            ) : null}
          </View>

          {MEALS.map((meal) => {
            const items = selectedItems.filter((i) => i.meal === meal.key);
            const kcal = sumMacros(items.map(itemMacros)).kcal;
            return (
              <Section key={meal.key} label={meal.label} right={items.length > 0 ? `${formatNumber(kcal, 0)}${NBSP}kcal` : undefined}>
                <ListGroup>
                  {items.map((i) => (
                    <FoodRow key={i.id} item={i} onPress={() => setItem(i)} />
                  ))}
                  <AddRow
                    title="Añadir alimento"
                    onPress={() =>
                      router.push({
                        pathname: '/alimentos',
                        params:
                          selected.kind === 'weekday'
                            ? { pickDay: String(selected.weekday), pickMeal: meal.key }
                            : { pickPlan: String(selected.planId), pickMeal: meal.key },
                      })
                    }
                  />
                </ListGroup>
              </Section>
            );
          })}

          {/* Of the week as it is written here: the same row as in Hoy (1.7.0). */}
          <ListGroup>
            <ListRow left={<RowIcon name="cart-outline" />} title="Lista de la compra" onPress={() => router.push('/compra')} />
          </ListGroup>
        </>
      )}

      <Sheet
        visible={item !== null}
        title={item?.foodName ?? ''}
        onClose={() => setItem(null)}
        action={item ? <Button kind="danger" icon="minus-circle-outline" title="Quitar" onPress={() => remove(item)} /> : null}>
        {item ? <GramsEditor key={item.id} item={item} onSave={(grams) => saveGrams(item, grams)} /> : null}
      </Sheet>

      <Sheet
        visible={amount !== null}
        title={amount?.kind === 'plan' ? amount.item.foodName : (amount?.entry.foodName ?? '')}
        onClose={() => setAmount(null)}
        action={
          amount?.kind === 'extra' ? (
            <Button kind="danger" icon="minus-circle-outline" title="Quitar" onPress={() => removeExtra(amount.entry)} />
          ) : null
        }>
        {amount?.kind === 'plan' ? (
          <GramsEditor
            key={`plan-${amount.item.id}`}
            item={{ ...amount.item, grams: amount.grams }}
            note={`Solo hoy. El plan sigue con ${formatNumber(amount.item.grams)}${NBSP}g.`}
            saveLabel={amount.eaten ? 'Guardar' : 'Guardar y marcar como comido'}
            onSave={saveAmount}
          />
        ) : amount?.kind === 'extra' ? (
          <GramsEditor key={`extra-${amount.entry.id}`} item={amount.entry} note="Fuera del plan, solo hoy." onSave={saveAmount} />
        ) : null}
      </Sheet>

      <Sheet visible={sheet === 'meal'} title="¿En qué comida?" onClose={() => setSheet(null)}>
        <ListGroup style={{ backgroundColor: colors.cardAlt }}>
          {hiddenMeals.map((m) => (
            <ListRow
              key={m.key}
              title={m.label}
              onPress={() => {
                setSheet(null);
                addToday(m.key);
              }}
            />
          ))}
        </ListGroup>
      </Sheet>

      <Sheet
        visible={sheet === 'copy'}
        title={selected.kind === 'weekday' ? `Copiar ${selectedInText} a…` : `Copiar ${selectedInText} a un día`}
        onClose={() => setSheet(null)}>
        {sheet === 'copy' ? <CopyDays from={selected.kind === 'weekday' ? selected.weekday : null} onCopy={copy} /> : null}
      </Sheet>

      <Sheet visible={sheet === 'new'} title="Nuevo plan de día" onClose={() => setSheet(null)}>
        {sheet === 'new' ? (
          <NewPlan
            copyLabel={
              selectedItems.length === 0
                ? null
                : selected.kind === 'weekday'
                  ? `Empezar con lo del ${selectedName.toLowerCase()}`
                  : `Empezar con lo de «${selectedName}»`
            }
            onCreate={create}
          />
        ) : null}
      </Sheet>

      <Sheet visible={sheet === 'swap'} title="Plan de hoy" onClose={() => setSheet(null)}>
        <ScrollView style={{ flexGrow: 0 }}>
          <ListGroup style={{ backgroundColor: colors.cardAlt }}>
            <PlanChoice
              title={WEEKDAY_NAMES[weekday]}
              subtitle={`El de siempre · ${kcalOf(weekdaySource(weekday))}`}
              selected={sameSource(todayPlan, weekdaySource(weekday))}
              onPress={() => changePlan(weekdaySource(weekday))}
            />
            {data.plans.map((plan) => (
              <PlanChoice
                key={plan.id}
                title={plan.name}
                subtitle={kcalOf(planSource(plan.id))}
                selected={sameSource(todayPlan, planSource(plan.id))}
                onPress={() => changePlan(planSource(plan.id))}
              />
            ))}
          </ListGroup>
        </ScrollView>
        <View style={{ gap: spacing.sm }}>
          <AppText variant="label">Como otro día</AppText>
          <DayPicker
            multiple={false}
            hide={[weekday]}
            value={todayPlan.kind === 'weekday' && todayPlan.weekday !== weekday ? [todayPlan.weekday] : []}
            onChange={(days) => {
              if (days[0]) changePlan(weekdaySource(days[0]));
            }}
          />
        </View>
        <AppText variant="caption">
          {data.plans.length === 0
            ? 'Solo cambia hoy. En Planes puedes crear planes de día para cuando comes distinto.'
            : 'Solo cambia hoy. Las comidas con algo marcado se quedan como están.'}
        </AppText>
      </Sheet>
    </Screen>
  );
}

/**
 * A meal of today: its circle ticks it whole, each food ticks itself and, held down, takes other
 * grams for today. Below, what was eaten off the plan and «Añadir alimento» (1.5.4).
 */
function TodayMeal({
  meal,
  from,
  onToggle,
  onAmount,
  onExtra,
  onAdd,
}: {
  meal: MealProgress<DietItem, DietLogEntry>;
  from: string | null;
  onToggle: (ids: number[], eaten: boolean) => void;
  onAmount: (item: DietItem, grams: number, eaten: boolean) => void;
  onExtra: (entry: DietLogEntry) => void;
  onAdd: () => void;
}) {
  const label = MEAL_LABEL[meal.meal];
  return (
    <View style={{ gap: spacing.sm }}>
      <MealTickHeader
        label={from ? `${label} · ${from}` : label}
        kcal={meal.listed.kcal}
        done={meal.done}
        onToggle={
          meal.items.length > 0
            ? () =>
                onToggle(
                  meal.items.map((i) => i.id),
                  !meal.done,
                )
            : undefined
        }
      />
      <ListGroup>
        {meal.items.map((i) => {
          const eaten = meal.eatenIds.has(i.id);
          const grams = meal.eatenGrams.get(i.id);
          return (
            <TickRow
              key={i.id}
              item={i}
              eaten={eaten}
              eatenGrams={grams}
              onToggle={() => onToggle([i.id], !eaten)}
              onAmount={() => onAmount(i, grams ?? i.grams, eaten)}
            />
          );
        })}
        {meal.extras.map((e) => (
          <ExtraRow key={`extra-${e.id}`} entry={e} onPress={() => onExtra(e)} />
        ))}
        <AddFoodRow title="Añadir alimento" onPress={onAdd} />
      </ListGroup>
    </View>
  );
}

/** A plan in «Plan de hoy»: the one the day is on is marked. */
function PlanChoice({ title, subtitle, selected, onPress }: { title: string; subtitle: string; selected: boolean; onPress: () => void }) {
  return (
    <ListRow
      left={<Icon name={selected ? 'radiobox-marked' : 'radiobox-blank'} size={22} color={selected ? colors.primary : colors.muted} />}
      title={title}
      subtitle={subtitle}
      onPress={onPress}
      chevron={false}
    />
  );
}

function NewPlan({ copyLabel, onCreate }: { copyLabel: string | null; onCreate: (name: string, copy: boolean) => Promise<string | null> }) {
  const [name, setName] = useState('');
  const [copy, setCopy] = useState(copyLabel !== null);
  const [error, setError] = useState<string | null>(null);
  const [busy, run] = useBusy();
  return (
    <>
      <TextField
        label="Nombre"
        value={name}
        onChangeText={(text) => {
          setName(text);
          setError(null);
        }}
        placeholder="Día de descanso"
        maxLength={PLAN_NAME_MAX}
        error={error ?? undefined}
        autoFocus
      />
      {copyLabel ? (
        <ListGroup style={{ backgroundColor: colors.cardAlt }}>
          <FormRow>
            <SwitchRow label={copyLabel} value={copy} onValueChange={setCopy} />
          </FormRow>
        </ListGroup>
      ) : null}
      <Button
        size="lg"
        title="Crear"
        disabled={!name.trim() || busy}
        onPress={run(async () => setError(await onCreate(name, copy && copyLabel !== null)))}
      />
    </>
  );
}

const styles = StyleSheet.create({
  plans: { gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  totals: { gap: spacing.md },
});
