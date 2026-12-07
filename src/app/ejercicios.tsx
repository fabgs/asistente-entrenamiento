import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { ExerciseList, sortByName } from '@/components/ExerciseList';
import { showSnackbar } from '@/components/Dialog';
import { SearchField } from '@/components/SearchField';
import { Button, EmptyState, HeaderButton, ListGroup, ListRow, Loading, RowIcon } from '@/components/ui';
import { listArchivedExercises, listExercises, type Exercise } from '@/db/repositories/exercises';
import { allExerciseMuscles } from '@/db/repositories/muscles';
import { addSlot } from '@/db/repositories/routines';
import { searchExercises } from '@/domain/exerciseSearch';
import { hasMuscles } from '@/domain/muscles';
import { useDb, useLoader } from '@/hooks/data';
import { queueWrite, reschedule } from '@/hooks/editing';
import { spacing } from '@/theme';

/**
 * Exercise catalog. With `pickFor` (a routine id), tapping an exercise adds it to that routine; with
 * `sinMusculos` (ids), only those of them still without muscles (from «N ejercicios sin músculos»);
 * with `archivados`, the archived ones, which open their editor to look at them or bring them back.
 */
export default function ExercisesScreen() {
  const { pickFor, sinMusculos, archivados, buscar } = useLocalSearchParams<{
    pickFor?: string;
    sinMusculos?: string;
    archivados?: string;
    /** What to open the list searching for: the exercise just created («Ver», 1.8.2). */
    buscar?: string;
  }>();
  const routineId = pickFor ? Number(pickFor) : null;
  const onlyIds = sinMusculos ? sinMusculos.split(',').map(Number) : null;
  const archivedOnly = archivados === '1';
  const db = useDb();
  const [query, setQuery] = useState(buscar ?? '');
  const [adding, setAdding] = useState(false);
  const { data } = useLoader(async (db) => {
    const archived = await listArchivedExercises(db);
    return { exercises: sortByName(archivedOnly ? archived : await listExercises(db)), archivedCount: archived.length, muscles: await allExerciseMuscles(db) };
  });

  const create = (name?: string) =>
    router.push({
      pathname: '/ejercicio/[id]',
      params: { id: 'nuevo', ...(pickFor ? { pickFor } : {}), ...(name ? { nombre: name } : {}) },
    });
  const header = (
    <Stack.Screen
      options={{
        title: onlyIds ? 'Sin músculos' : archivedOnly ? 'Archivados' : routineId === null ? 'Ejercicios' : 'Añadir ejercicio',
        headerRight:
          onlyIds || archivedOnly ? undefined : () => <HeaderButton icon="plus" label="Nuevo ejercicio" onPress={() => create()} />,
      }}
    />
  );

  if (!data) {
    return (
      <>
        {header}
        <Loading />
      </>
    );
  }

  const wanted = query.trim();
  const visible = searchExercises(
    wanted,
    data.exercises.filter((e) => !onlyIds || (onlyIds.includes(e.id) && !hasMuscles(data.muscles.get(e.id)))),
    data.muscles,
  );

  const choose = async (exercise: Exercise) => {
    if (routineId === null) {
      router.push(`/ejercicio/${exercise.id}`);
      return;
    }
    if (adding) return;
    setAdding(true);
    try {
      const slotId = await queueWrite(() => addSlot(db, routineId, exercise));
      reschedule(db);
      router.replace(`/slot/${slotId}?recien=1`);
      showSnackbar(`«${exercise.name}», añadido a la rutina`);
    } finally {
      setAdding(false);
    }
  };

  const empty =
    onlyIds ? (
      <EmptyState icon="check-circle-outline" title="Ya tienen músculos" text="Sus series cuentan en tu semana." />
    ) : archivedOnly ? (
      <EmptyState
        icon={wanted ? 'magnify' : 'archive-outline'}
        title={wanted ? 'Ningún ejercicio coincide' : 'No hay ejercicios archivados'}
      />
    ) : (
      <EmptyState
        icon={wanted ? 'magnify' : 'dumbbell'}
        title={wanted ? 'Ningún ejercicio coincide' : 'Sin ejercicios todavía'}
        action={
          <View style={styles.emptyAction}>
            <Button
              kind="secondary"
              icon="plus"
              title={wanted ? `Crear «${query.trim()}»` : 'Nuevo ejercicio'}
              onPress={() => create(wanted ? query.trim() : undefined)}
            />
          </View>
        }
      />
    );

  return (
    <>
      {header}
      {/* Alphabetical. Only the rows in view are drawn: the big catalog has hundreds (1.8.0). */}
      <ExerciseList
        exercises={visible}
        muscles={data.muscles}
        onPress={choose}
        header={<SearchField value={query} onChangeText={setQuery} />}
        scrollKey={query}
        empty={empty}
        footer={
          // Archived: out of the catalog and the pickers, with their history; from here they come back.
          routineId === null && !onlyIds && !archivedOnly && !wanted && data.archivedCount > 0 ? (
            <ListGroup>
              <ListRow
                left={<RowIcon name="archive-outline" />}
                title="Ejercicios archivados"
                right={String(data.archivedCount)}
                onPress={() => router.push({ pathname: '/ejercicios', params: { archivados: '1' } })}
              />
            </ListGroup>
          ) : null
        }
      />
    </>
  );
}

const styles = StyleSheet.create({
  emptyAction: { alignSelf: 'stretch', marginTop: spacing.sm },
});
