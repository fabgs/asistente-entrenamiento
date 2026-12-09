import { useState } from 'react';
import { ExerciseRecords } from '@/components/RecordRows';
import { SearchField } from '@/components/SearchField';
import { EmptyState, Loading, Screen, Section } from '@/components/ui';
import { allExerciseMuscles } from '@/db/repositories/muscles';
import { loadExerciseRecords } from '@/db/repositories/records';
import { searchExercises } from '@/domain/exerciseSearch';
import { localDateString } from '@/domain/schedule';
import { useLoader } from '@/hooks/data';

/**
 * Progreso (1.8.8, PLAN.md §6.6): every exercise with sets, with its best one, to open its progress.
 * The one list of them with a search field; from Rutinas («Progreso por ejercicio») and from Récords
 * («Todos los ejercicios»). Those of the routines first, in their order; the others, alphabetically.
 */
export default function ProgressListScreen() {
  const [query, setQuery] = useState('');
  const { data } = useLoader(async (db) => ({
    today: localDateString(new Date()),
    ...(await loadExerciseRecords(db)),
    muscles: await allExerciseMuscles(db),
  }));

  if (!data) return <Loading />;
  const { today, routines, others, muscles } = data;

  if (routines.length + others.length === 0) {
    return (
      <Screen>
        <EmptyState icon="chart-line" title="Sin ejercicios todavía" text="Aquí verás cómo progresas en cada ejercicio que entrenes." />
      </Screen>
    );
  }

  const wanted = query.trim();
  const found = wanted
    ? searchExercises(
        wanted,
        [...routines, ...others].map((row) => ({ id: row.exerciseId, name: row.name, equipment: row.equipment, row })),
        muscles,
      ).map((f) => f.row)
    : null;

  return (
    <Screen top={<SearchField value={query} onChangeText={setQuery} />} scrollKey={query}>
      {found ? (
        found.length > 0 ? (
          <ExerciseRecords rows={found} muscles={muscles} today={today} />
        ) : (
          <EmptyState icon="magnify" title="Ningún ejercicio con series coincide" />
        )
      ) : (
        <>
          {routines.length > 0 ? (
            <Section label="Tus rutinas" right={String(routines.length)}>
              <ExerciseRecords rows={routines} muscles={muscles} today={today} />
            </Section>
          ) : null}
          {others.length > 0 ? (
            <Section label={routines.length > 0 ? 'Otros ejercicios' : 'Ejercicios'} right={String(others.length)}>
              <ExerciseRecords rows={others} muscles={muscles} today={today} />
            </Section>
          ) : null}
        </>
      )}
    </Screen>
  );
}
