import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { showActions, showDialog, showPrompt, showSnackbar } from '@/components/Dialog';
import { FormRow } from '@/components/FormRow';
import { routineCounts } from '@/components/RoutineCard';
import { SlotRow } from '@/components/SlotRow';
import {
  AddRow,
  AppText,
  Button,
  DayPicker,
  EditableTitle,
  EmptyState,
  ExerciseIcon,
  HeaderButton,
  IconButton,
  ListGroup,
  ListRow,
  Loading,
  ROW_ICON_INSET,
  RowIcon,
  Screen,
  Section,
  SwitchRow,
} from '@/components/ui';
import { allExerciseMuscles, loadPlanWarnings } from '@/db/repositories/muscles';
import {
  archiveRoutine,
  getRoutine,
  listSlots,
  moveSlot,
  moveSlotToTop,
  renameRoutine,
  setRoutineWarmup,
  setRoutineWeekdays,
  type Slot,
} from '@/db/repositories/routines';
import type { ExerciseMuscles } from '@/domain/muscles';
import { planWarningText } from '@/domain/planWarnings';
import type { IsoWeekday } from '@/domain/types';
import { useDb, useLoader } from '@/hooks/data';
import { queueWrite, reschedule, useSavedAtOnce } from '@/hooks/editing';
import { colors, spacing } from '@/theme';

/** Editor of a routine: name (tapping the title), days and exercises; everything saves at once. */
export default function RoutineEditorScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const routineId = Number(id);
  const db = useDb();
  const [sorting, setSorting] = useState(false);
  const { data, reload } = useLoader(async (db) => {
    const routine = await getRoutine(db, routineId);
    if (!routine) return null;
    // Avisos del plan (1.6.0): those of the whole week that this routine is part of.
    const warnings = (await loadPlanWarnings(db)).filter((w) => w.routineIds.includes(routineId));
    return { routine, slots: await listSlots(db, routineId), muscles: await allExerciseMuscles(db), warnings };
  });
  const [days, setDays] = useSavedAtOnce<IsoWeekday[]>(data?.routine.weekdays ?? [], async (next) => {
    await setRoutineWeekdays(db, routineId, next);
    reschedule(db);
    await reload();
  });
  const [warmup, setWarmup] = useSavedAtOnce<boolean>(data?.routine.warmup ?? false, async (on) => {
    await setRoutineWarmup(db, routineId, on);
    reschedule(db);
    await reload();
  });

  const remove = () =>
    showDialog(
      '¿Borrar la rutina?',
      'Desaparece de Rutinas y de la semana. Los entrenos que ya hiciste siguen en el historial.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Borrar',
          style: 'destructive',
          onPress: async () => {
            await queueWrite(() => archiveRoutine(db, routineId));
            reschedule(db);
            router.back();
          },
        },
      ],
    );

  // The name is the title of the page (it is edited there), so the header has none.
  const header = (
    <Stack.Screen
      options={{
        headerTitle: '',
        headerRight: data
          ? () => (
              <HeaderButton
                icon="dots-vertical"
                label="Más acciones"
                onPress={() =>
                  showActions([{ text: 'Borrar rutina', icon: 'trash-can-outline', destructive: true, onPress: remove }])
                }
              />
            )
          : undefined,
      }}
    />
  );

  if (data === undefined) {
    return (
      <>
        {header}
        <Loading />
      </>
    );
  }
  if (data === null) {
    return (
      <Screen>
        {header}
        <EmptyState icon="dumbbell" title="Esta rutina ya no existe" />
      </Screen>
    );
  }

  const { routine, slots } = data;
  const ordering = sorting && slots.length > 1;

  const rename = async () => {
    const name = (await showPrompt('Nombre de la rutina', { value: routine.name, confirm: 'Guardar' }))?.trim();
    if (!name || name === routine.name) return;
    await queueWrite(() => renameRoutine(db, routineId, name));
    reschedule(db);
    reload();
  };

  const move = async (slot: Slot, delta: -1 | 1 | 'top') => {
    await queueWrite(() => (delta === 'top' ? moveSlotToTop(db, slot.id) : moveSlot(db, slot.id, delta)));
    reschedule(db);
    reload();
  };
  const addExercise = () => router.push({ pathname: '/ejercicios', params: { pickFor: String(routineId) } });

  return (
    <Screen>
      {header}
      <View style={styles.titleBlock}>
        <EditableTitle value={routine.name} onEdit={rename} />
        <AppText variant="secondary">{routineCounts(slots)}</AppText>
      </View>

      <Section label="Días">
        <DayPicker value={days} onChange={setDays} />
        {days.length === 0 ? (
          <AppText variant="caption">Sin día, no sale en Hoy: toca los días en que la haces.</AppText>
        ) : null}
      </Section>

      {/* In the order of the workout: the days, the warm-up, the exercises. */}
      <ListGroup>
        <FormRow>
          <SwitchRow
            label="Calentamiento al empezar"
            subtitle="Un cronómetro antes del primer ejercicio"
            value={warmup}
            onValueChange={setWarmup}
          />
        </FormRow>
      </ListGroup>

      <Section
        label="Ejercicios"
        right={
          // «Añadir» up here too (1.8.2): with a long routine the row at the end was two screens down.
          <View style={styles.sectionActions}>
            {ordering ? null : <Button kind="text" icon="plus" title="Añadir" accessibilityLabel="Añadir ejercicio" onPress={addExercise} />}
            {slots.length > 1 ? (
              <Button
                kind="text"
                icon={ordering ? 'check' : 'swap-vertical'}
                title={ordering ? 'Hecho' : 'Ordenar'}
                onPress={() => {
                  // Each move is saved as it is made: «Hecho» only says so.
                  if (ordering) showSnackbar('Orden guardado');
                  setSorting(!ordering);
                }}
              />
            ) : null}
          </View>
        }>
        <ListGroup inset={ROW_ICON_INSET}>
          {slots.map((slot, i) =>
            ordering ? (
              <SortRow
                key={slot.id}
                name={slot.exerciseName}
                muscles={data.muscles.get(slot.exerciseId)}
                onTop={i > 1 ? () => move(slot, 'top') : undefined}
                onUp={i > 0 ? () => move(slot, -1) : undefined}
                onDown={i < slots.length - 1 ? () => move(slot, 1) : undefined}
              />
            ) : (
              <SlotRow
                key={slot.id}
                slot={slot}
                muscles={data.muscles.get(slot.exerciseId)}
                onPress={() => router.push(`/slot/${slot.id}`)}
                hint="Abre el ejercicio de la rutina"
              />
            ),
          )}
          {ordering ? null : <AddRow title="Añadir ejercicio" onPress={addExercise} />}
        </ListGroup>
      </Section>

      {data.warnings.length > 0 && !ordering ? (
        <Section label="Avisos del plan">
          <ListGroup inset={ROW_ICON_INSET}>
            {data.warnings.map((w) => {
              const { title, detail } = planWarningText(w);
              return (
                <ListRow
                  key={title}
                  left={<RowIcon name="alert-outline" color={colors.warning} />}
                  title={title}
                  subtitle={
                    <AppText variant="secondary">{detail}</AppText>
                  }
                  chevron={false}
                />
              );
            })}
          </ListGroup>
          <AppText variant="caption">De toda la semana: las rutinas, sus días y el cardio.</AppText>
        </Section>
      ) : null}
    </Screen>
  );
}

/**
 * A row while ordering: not a button itself, so that each arrow is its own control. The arrow that
 * cannot be used is not drawn, but keeps its place.
 */
function SortRow({
  name,
  muscles,
  onTop,
  onUp,
  onDown,
}: {
  name: string;
  muscles: ExerciseMuscles | undefined;
  /** Straight to the first place (1.8.2): from the end of a routine it was one tap per place. */
  onTop?: () => void;
  onUp?: () => void;
  onDown?: () => void;
}) {
  return (
    <View style={styles.sortRow}>
      <ExerciseIcon muscles={muscles} />
      <AppText variant="rowTitle" style={styles.flex}>
        {name}
      </AppText>
      <View style={styles.arrows}>
        <View style={styles.arrowPlace}>
          {onTop ? (
            <IconButton icon="chevron-double-up" size={22} color={colors.muted} label={`Poner ${name} al principio`} onPress={onTop} />
          ) : null}
        </View>
        <View style={styles.arrowPlace}>
          {onUp ? <IconButton icon="chevron-up" size={22} color={colors.muted} label={`Subir ${name}`} onPress={onUp} /> : null}
        </View>
        <View style={styles.arrowPlace}>
          {onDown ? <IconButton icon="chevron-down" size={22} color={colors.muted} label={`Bajar ${name}`} onPress={onDown} /> : null}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  titleBlock: { gap: spacing.xs },
  flex: { flex: 1 },
  // The text buttons keep their 44 dp touch box without making the label row taller.
  sectionActions: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginVertical: -spacing.md },
  sortRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 56,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xs,
  },
  // The last icon lines up with the 16 dp margin of the row.
  arrows: { flexDirection: 'row', marginRight: -spacing.sm },
  // Three arrows since 1.8.2: 40 dp each (the buttons, 48, overlap a little) leaves the name its room.
  arrowPlace: { width: 40, height: 48, alignItems: 'center', justifyContent: 'center' },
});
