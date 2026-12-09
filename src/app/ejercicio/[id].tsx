import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { showActions, showDialog, showSnackbar } from '@/components/Dialog';
import { FormRow } from '@/components/FormRow';
import { MusclePickerSheet } from '@/components/MusclePicker';
import {
  AppText,
  BottomBar,
  Button,
  EmptyState,
  HeaderButton,
  RowIcon,
  ListGroup,
  ListRow,
  Loading,
  NumberRow,
  Screen,
  Segmented,
  SwitchRow,
  TextField,
} from '@/components/ui';
import {
  archiveExercise,
  createExercise,
  exerciseNameTaken,
  getExercise,
  isExerciseArchived,
  restoreExercise,
  updateExercise,
  type Exercise,
  type ExerciseFields,
} from '@/db/repositories/exercises';
import { getExerciseMuscles, setExerciseMuscles } from '@/db/repositories/muscles';
import { exerciseSessions, exerciseUnit } from '@/db/repositories/progress';
import { addSlot } from '@/db/repositories/routines';
import { getSettings } from '@/db/repositories/settings';
import { formatEquipment, formatKg, formatSetGroups } from '@/domain/format';
import { INCREMENT_LIMITS } from '@/domain/progression';
import { muscleLabel, NO_MUSCLES, type ExerciseMuscles, type Muscle } from '@/domain/muscles';
import type { ExerciseType } from '@/domain/types';
import { useDb, useLoader } from '@/hooks/data';
import { queueWrite, reschedule, useSaveGuard } from '@/hooks/editing';
import { spacing } from '@/theme';

const EMPTY: Exercise = { id: 0, name: '', type: 'external', equipment: null, incrementKg: null, notes: null, pair: false };

const TYPES: { value: ExerciseType; label: string }[] = [
  { value: 'external', label: 'Carga externa' },
  { value: 'bodyweight', label: 'Peso corporal' },
];

/**
 * Create (`id = nuevo`, optionally with `nombre`) or edit an exercise of the catalog. With `pickFor`
 * (a routine id), the new exercise is also added to that routine.
 */
export default function ExerciseEditorScreen() {
  const { id, pickFor, nombre } = useLocalSearchParams<{ id: string; pickFor?: string; nombre?: string }>();
  const isNew = id === 'nuevo';
  const { data } = useLoader(async (db) => {
    const exercise = isNew ? { ...EMPTY, name: nombre ?? '' } : await getExercise(db, Number(id));
    const last = exercise && !isNew ? ((await exerciseSessions(db, exercise.id))[0] ?? null) : null;
    return {
      exercise,
      muscles: exercise && !isNew ? await getExerciseMuscles(db, exercise.id) : NO_MUSCLES,
      lastTime: last
        ? formatSetGroups(last.sets, exercise?.type === 'bodyweight', exercise?.pair, await exerciseUnit(db, exercise!.id))
        : null,
      archived: exercise && !isNew ? await isExerciseArchived(db, exercise.id) : false,
      defaultIncrement: (await getSettings(db)).defaultIncrementKg,
    };
  });

  if (!data) {
    return (
      <>
        <Stack.Screen options={{ title: isNew ? 'Nuevo ejercicio' : 'Editar ejercicio' }} />
        <Loading />
      </>
    );
  }
  if (!data.exercise) {
    return (
      <Screen>
        <EmptyState icon="dumbbell" title="Este ejercicio ya no existe" />
      </Screen>
    );
  }
  return (
    <ExerciseForm
      key={data.exercise.id}
      exercise={data.exercise}
      savedMuscles={data.muscles}
      isNew={isNew}
      lastTime={data.lastTime}
      archived={data.archived}
      defaultIncrement={data.defaultIncrement}
      pickFor={pickFor ? Number(pickFor) : null}
    />
  );
}

function ExerciseForm({
  exercise,
  savedMuscles,
  isNew,
  lastTime,
  archived,
  defaultIncrement,
  pickFor,
}: {
  exercise: Exercise;
  savedMuscles: ExerciseMuscles;
  isNew: boolean;
  lastTime: string | null;
  /** Out of the catalog (Ejercicios → Archivados): it can come back. */
  archived: boolean;
  defaultIncrement: number;
  pickFor: number | null;
}) {
  const db = useDb();
  const [name, setName] = useState(exercise.name);
  const [type, setType] = useState<ExerciseType>(exercise.type);
  const [equipment, setEquipment] = useState(formatEquipment(exercise.equipment) ?? '');
  const [ownIncrement, setOwnIncrement] = useState(exercise.incrementKg !== null);
  const [increment, setIncrement] = useState(exercise.incrementKg ?? defaultIncrement);
  const [notes, setNotes] = useState(exercise.notes ?? '');
  const [pair, setPair] = useState(exercise.pair);
  const [muscles, setMuscles] = useState(savedMuscles);
  const [picking, setPicking] = useState<'primary' | 'secondary' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // A muscle is either primary or secondary: choosing it as one takes it out of the other.
  const pickMuscles = (list: Muscle[]) =>
    setMuscles((m) =>
      picking === 'primary'
        ? { primary: list, secondary: m.secondary.filter((x) => !list.includes(x)) }
        : { primary: m.primary, secondary: list },
    );

  const fields: ExerciseFields = {
    name: name.trim(),
    type,
    equipment: equipment.trim() || null,
    incrementKg: ownIncrement ? increment : null,
    notes: notes.trim() || null,
    // Only weights can be held in two hands.
    pair: type === 'external' && pair,
  };
  // As the form would save it, so that an untouched exercise is not "changed".
  const initial: ExerciseFields = {
    name: exercise.name.trim(),
    type: exercise.type,
    equipment: formatEquipment(exercise.equipment)?.trim() || null,
    incrementKg: exercise.incrementKg,
    notes: exercise.notes?.trim() || null,
    pair: exercise.type === 'external' && exercise.pair,
  };
  const dirty = JSON.stringify(fields) !== JSON.stringify(initial) || JSON.stringify(muscles) !== JSON.stringify(savedMuscles);
  const canSave = fields.name !== '' && (isNew || dirty);

  /** Saves; for a new exercise picked for a routine, also adds it and returns its slot. */
  const save = async (): Promise<number | boolean> => {
    if (!fields.name) {
      setError('Ponle un nombre');
      return false;
    }
    if (await exerciseNameTaken(db, fields.name, isNew ? undefined : exercise.id)) {
      setError('Ya hay un ejercicio con ese nombre');
      return false;
    }
    try {
      return await queueWrite(async () => {
        if (!isNew) {
          await updateExercise(db, exercise.id, fields);
          await setExerciseMuscles(db, exercise.id, muscles);
          return true;
        }
        const id = await createExercise(db, fields);
        // A deleted exercise brought back by its name keeps its muscles unless new ones were chosen.
        if (muscles.primary.length + muscles.secondary.length > 0) await setExerciseMuscles(db, id, muscles);
        return pickFor === null ? true : addSlot(db, pickFor, { id, type });
      });
    } catch {
      setError('No se pudo guardar: prueba con otro nombre');
      return false;
    } finally {
      if (isNew && pickFor !== null) reschedule(db);
    }
  };
  const leave = useSaveGuard(dirty, async () => (await save()) !== false);

  const submit = async () => {
    setSaving(true);
    try {
      const saved = await save();
      if (saved === false) return;
      leave();
      // Picked for a routine: straight into its settings, leaving the picker behind.
      if (typeof saved === 'number') {
        router.replace(`/slot/${saved}?recien=1`);
        showSnackbar('Ejercicio creado y añadido a la rutina');
      } else if (isNew) {
        // Where it went (1.8.2): back in Rutinas, three of five testers looked for it without finding it.
        const created = fields.name;
        showSnackbar(`«${created}» ya está en el catálogo`, {
          label: 'Ver',
          onPress: () => router.push({ pathname: '/ejercicios', params: { buscar: created } }),
        });
      } else showSnackbar('Ejercicio guardado');
    } finally {
      setSaving(false);
    }
  };

  const archive = () =>
    showDialog(
      '¿Archivar el ejercicio?',
      'Sale del catálogo y no se puede elegir. Las rutinas que lo usan y su historial no cambian; lo recuperas desde «Ejercicios archivados», al final del catálogo.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Archivar',
          onPress: async () => {
            await queueWrite(() => archiveExercise(db, exercise.id));
            leave();
          },
        },
      ],
    );
  const restore = async () => {
    await queueWrite(() => restoreExercise(db, exercise.id));
    showSnackbar('Ejercicio recuperado: vuelve al catálogo');
    router.back();
  };

  return (
    <Screen
      footer={
        <BottomBar>
          <Button
            size="lg"
            title={isNew && pickFor !== null ? 'Añadir a la rutina' : 'Guardar'}
            disabled={!canSave || saving}
            onPress={submit}
            style={styles.flex}
          />
        </BottomBar>
      }>
      <Stack.Screen
        options={{
          title: isNew ? 'Nuevo ejercicio' : 'Editar ejercicio',
          headerRight: isNew
            ? undefined
            : () => (
                <HeaderButton
                  icon="dots-vertical"
                  label="Más acciones"
                  onPress={() =>
                    showActions([
                      ...(lastTime ? [{ text: 'Ver progreso', icon: 'chart-line' as const, onPress: () => router.push(`/progreso/${exercise.id}`) }] : []),
                      archived
                        ? { text: 'Recuperar ejercicio', icon: 'archive-arrow-up-outline', onPress: restore }
                        : { text: 'Archivar ejercicio', icon: 'archive-outline', onPress: archive },
                    ])
                  }
                />
              ),
        }}
      />
      {archived ? (
        <AppText variant="secondary">Archivado: no sale en el catálogo ni al elegir ejercicios. Recupéralo desde el menú de arriba.</AppText>
      ) : null}

      {/* Up here (1.8.8), as in the exercise of a routine: at the end, under the notes and called
          «Últimas sesiones», nobody who came for the progress found it. */}
      {lastTime ? (
        <ListGroup>
          <ListRow
            left={<RowIcon name="chart-line" />}
            title="Ver progreso"
            subtitle={`Última vez: ${lastTime}`}
            onPress={() => router.push(`/progreso/${exercise.id}`)}
          />
        </ListGroup>
      ) : null}
      <View style={styles.fields}>
        <TextField
          label="Nombre"
          value={name}
          onChangeText={(text) => {
            setName(text);
            setError(null);
          }}
          placeholder="Press militar"
          error={error ?? undefined}
        />
        <View style={styles.field}>
          <AppText variant="label">Tipo</AppText>
          <Segmented options={TYPES} value={type} onChange={setType} />
          <AppText variant="caption">
            {type === 'external'
              ? 'Con peso que se pone: barra, mancuernas, máquina o polea.'
              : 'Con tu propio peso (flexiones, dominadas); se le puede añadir lastre.'}
          </AppText>
        </View>
        <TextField label="Material" value={equipment} onChangeText={setEquipment} placeholder="Barra, mancuernas…" />
      </View>

      <ListGroup>
        <MuscleRow title="Músculos principales" muscles={muscles.primary} onPress={() => setPicking('primary')} />
        <MuscleRow title="Músculos secundarios" muscles={muscles.secondary} onPress={() => setPicking('secondary')} />
      </ListGroup>
      {muscles.primary.length === 0 ? (
        <AppText variant="caption" style={styles.underGroup}>
          Sin un músculo principal, sus series no cuentan en «Series por músculo».
        </AppText>
      ) : null}

      <ListGroup>
        {type === 'external' ? (
          <FormRow>
            <SwitchRow
              label="Dos mancuernas"
              subtitle="El peso es el de cada una"
              value={pair}
              onValueChange={setPair}
            />
          </FormRow>
        ) : null}
        <FormRow>
          <SwitchRow
            label="Incremento propio"
            subtitle={`Por defecto ${formatKg(defaultIncrement)}`}
            value={ownIncrement}
            onValueChange={setOwnIncrement}
          />
        </FormRow>
        {ownIncrement ? (
          <FormRow>
            <NumberRow
              label="Incremento"
              value={increment}
              onChange={setIncrement}
              step={INCREMENT_LIMITS.step}
              min={INCREMENT_LIMITS.min}
              max={INCREMENT_LIMITS.max}
              format={formatKg}
            />
          </FormRow>
        ) : null}
      </ListGroup>

      <TextField label="Notas" value={notes} onChangeText={setNotes} multiline />

      <MusclePickerSheet
        visible={picking !== null}
        title={picking === 'secondary' ? 'Músculos secundarios' : 'Músculos principales'}
        selected={picking === 'secondary' ? muscles.secondary : muscles.primary}
        hidden={picking === 'secondary' ? muscles.primary : []}
        onChange={pickMuscles}
        onClose={() => setPicking(null)}
      />
    </Screen>
  );
}

function MuscleRow({ title, muscles, onPress }: { title: string; muscles: Muscle[]; onPress: () => void }) {
  return muscles.length > 0 ? (
    <ListRow title={title} subtitle={muscles.map(muscleLabel).join(', ')} onPress={onPress} />
  ) : (
    <ListRow title={title} right={<AppText variant="secondary">Elegir</AppText>} onPress={onPress} />
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  fields: { gap: spacing.lg },
  field: { gap: 6 },
  // Under its group, as its foot: closer than the gap between the blocks of the screen.
  underGroup: { marginTop: -spacing.sm, paddingHorizontal: spacing.lg },
});
