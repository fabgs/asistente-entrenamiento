import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ExerciseRecords, WalkSections } from '@/components/RecordRows';
import { AppText, EmptyState, ExerciseIcon, Figure, ListGroup, ListRow, Loading, ROW_ICON_INSET, RowIcon, Screen, Section, Stat, StatRow } from '@/components/ui';
import { allExerciseMuscles } from '@/db/repositories/muscles';
import { loadYearRecords } from '@/db/repositories/records';
import { formatNumber } from '@/domain/format';
import { formatMonth } from '@/domain/progress';
import { formatLifted, liftedFigure } from '@/domain/records';
import { localDateString } from '@/domain/schedule';
import { useLoader } from '@/hooks/data';

/** How many of the records of the year are shown before «Todos los récords»: 31 rows hid what follows. */
const BESTS_SHOWN = 5;

/**
 * One year of Récords (1.8.8, PLAN.md §6.6), from its row in «Por año»: its totals, its months, the
 * exercises whose best set is of that year, the most trained and its walks. Only figures.
 */
export default function YearRecordsScreen() {
  const { year } = useLocalSearchParams<{ year: string }>();
  const valid = /^\d{4}$/.test(year);
  const [allBests, setAllBests] = useState(false);
  const { data } = useLoader(async (db) => {
    if (!valid) return null;
    const today = localDateString(new Date());
    return { today, records: await loadYearRecords(db, year, today), muscles: await allExerciseMuscles(db) };
  });
  // From the first frame: on iOS a title set once loaded is seen changing.
  const header = <Stack.Screen options={{ title: valid ? year : 'Récords' }} />;

  if (data === undefined) {
    return (
      <>
        {header}
        <Loading />
      </>
    );
  }
  if (data === null || data.records.totals.workouts === 0) {
    return (
      <Screen>
        {header}
        <EmptyState icon="chart-box-outline" title="Sin entrenos ese año" />
      </Screen>
    );
  }

  const { today, records, muscles } = data;
  const { totals, months, bests, mostTrained, walks } = records;
  // «Enero» without its year: the screen is the year.
  const monthName = (month: number) => formatMonth(`${year}-${String(month).padStart(2, '0')}`, new Date(Number(year), 0, 1));

  return (
    <Screen>
      {header}
      <Section label="Totales">
        <StatRow>
          <Stat label="Entrenos" value={formatNumber(totals.workouts, 0)} />
          <Stat label="Series" value={formatNumber(totals.sets, 0)} />
          <Stat label="Reps" value={formatNumber(totals.reps, 0)} />
        </StatRow>
        <StatRow>
          <Stat label="Kilos movidos" {...liftedFigure(totals.kg)} />
          <Stat label="Por semana" value={formatNumber(totals.perWeek, 1)} />
        </StatRow>
      </Section>

      <Section label="Por mes">
        <ListGroup>
          {months.map((m) => (
            <ListRow
              key={m.month}
              title={monthName(m.month)}
              subtitle={[`${formatNumber(m.sets, 0)} ${m.sets === 1 ? 'serie' : 'series'}`, m.kg > 0 ? formatLifted(m.kg) : null].filter(Boolean).join(' · ')}
              right={<Figure value={formatNumber(m.workouts, 0)} caption={m.workouts === 1 ? 'entreno' : 'entrenos'} />}
            />
          ))}
        </ListGroup>
      </Section>

      {bests.length > 0 ? (
        <Section label={`Récords de ${year}`} right={String(bests.length)}>
          <ExerciseRecords rows={allBests ? bests : bests.slice(0, BESTS_SHOWN)} muscles={muscles} today={today}>
            {!allBests && bests.length > BESTS_SHOWN ? (
              <ListRow
                left={<RowIcon name="chevron-down" />}
                title={`Todos los récords de ${year}`}
                right={String(bests.length)}
                chevron={false}
                onPress={() => setAllBests(true)}
              />
            ) : null}
          </ExerciseRecords>
          <AppText variant="caption">Los ejercicios cuya mejor serie es de este año.</AppText>
        </Section>
      ) : null}

      {mostTrained.length > 0 ? (
        <Section label="Lo más entrenado">
          <ListGroup inset={ROW_ICON_INSET}>
            {mostTrained.map((m) => (
              <ListRow
                key={m.exerciseId}
                left={<ExerciseIcon muscles={muscles.get(m.exerciseId)} />}
                title={m.name}
                right={<Figure value={formatNumber(m.sessions, 0)} caption={m.sessions === 1 ? 'entreno' : 'entrenos'} />}
                onPress={() => router.push(`/progreso/${m.exerciseId}`)}
              />
            ))}
          </ListGroup>
        </Section>
      ) : null}

      <WalkSections walks={walks} today={today} />
    </Screen>
  );
}
