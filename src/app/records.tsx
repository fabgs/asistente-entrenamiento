import { router } from 'expo-router';
import { ExerciseRecords, WalkSections } from '@/components/RecordRows';
import { AppText, EmptyState, Figure, ListGroup, ListRow, Loading, RowIcon, Screen, Section, Stat, StatRow } from '@/components/ui';
import { allExerciseMuscles } from '@/db/repositories/muscles';
import { loadRecords } from '@/db/repositories/records';
import { formatDateWithYear, formatMinutes, formatNumber } from '@/domain/format';
import { countOf } from '@/domain/progress';
import { formatLifted, formatRecordDate, latestRecords, liftedFigure } from '@/domain/records';
import { localDateString } from '@/domain/schedule';
import { formatOverPlan, formatRest } from '@/domain/workoutTimes';
import { useLoader } from '@/hooks/data';

/** How many exercises «Últimos récords» shows; the rest are in the list of Progreso. */
const LATEST = 3;

/**
 * Récords (PLAN.md §6.6, 1.4.7), from Perfil: totals of all time and by year (each year opens its own
 * screen, 1.8.8), the latest best sets, the times of the workouts and the walks. The best set of
 * every exercise was a list of 22 rows here until 1.8.8: it is the list of Progreso now, with a
 * search field. No celebrations: the date of a record says if it is recent.
 */
export default function RecordsScreen() {
  const { data } = useLoader(async (db) => {
    const today = localDateString(new Date());
    return { today, records: await loadRecords(db, today), muscles: await allExerciseMuscles(db) };
  });

  if (!data) return <Loading />;
  const { today, records, muscles } = data;

  const { totals, years, times, walks } = records;
  if (totals.workouts === 0) {
    return (
      <Screen>
        <EmptyState icon="chart-box-outline" title="Sin entrenos todavía" text="Tus totales y récords salen al terminar el primero." />
      </Screen>
    );
  }

  const exercises = [...records.routines, ...records.others];
  const latest = latestRecords(exercises, LATEST);
  const hasTimes = times.routines.length > 0 || times.warmup !== null || times.rests.medianMs !== null;

  return (
    <Screen>
      <Section label="Totales">
        <StatRow>
          <Stat label="Entrenos" value={formatNumber(totals.workouts, 0)} />
          <Stat label="Series" value={formatNumber(totals.sets, 0)} />
          <Stat label="Reps" value={formatNumber(totals.reps, 0)} />
        </StatRow>
        <StatRow>
          <Stat label="Kilos movidos" {...liftedFigure(totals.kg)} caption="El volumen de todos tus entrenos; del peso corporal, solo el lastre" />
        </StatRow>
        {totals.since ? (
          <AppText variant="caption">
            {[`Desde el ${formatDateWithYear(totals.since)}`, totals.imported > 0 ? countOf(totals.imported, 'importado', 'importados') : null]
              .filter(Boolean)
              .join(' · ')}
          </AppText>
        ) : null}
      </Section>

      {years.length > 0 ? (
        <Section label="Por año">
          <ListGroup>
            {years.map((y) => (
              <ListRow
                key={y.year}
                title={y.year}
                subtitle={
                  // Two lines: with the kilos (1.6.0) it does not fit in one at a large font size.
                  <AppText variant="secondary" numberOfLines={2}>
                    {[
                      countOf(y.workouts, 'entreno', 'entrenos'),
                      `${formatNumber(y.sets, 0)} ${y.sets === 1 ? 'serie' : 'series'}`,
                      y.kg > 0 ? formatLifted(y.kg) : null,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </AppText>
                }
                right={<Figure value={formatNumber(y.perWeek, 1)} caption="por semana" />}
                onPress={() => router.push(`/records/${y.year}`)}
              />
            ))}
          </ListGroup>
        </Section>
      ) : null}

      {exercises.length > 0 ? (
        <Section label={latest.length > 0 ? 'Últimos récords' : 'Ejercicios'}>
          <ExerciseRecords rows={latest} muscles={muscles} today={today}>
            <ListRow
              left={<RowIcon name="chart-line" />}
              title="Todos los ejercicios"
              right={String(exercises.length)}
              onPress={() => router.push('/progreso')}
            />
          </ExerciseRecords>
        </Section>
      ) : null}

      {hasTimes ? (
        <Section label="Tiempos">
          <ListGroup>
            {times.routines.map((r) => (
              <ListRow
                key={r.id}
                title={r.name}
                subtitle={`Mediana de ${countOf(r.count, 'entreno', 'entrenos')}`}
                right={formatMinutes(r.medianMs)}
              />
            ))}
            {times.warmup ? (
              <ListRow title="Calentamiento" subtitle={`Mediana de ${times.warmup.count}`} right={formatMinutes(times.warmup.medianMs)} />
            ) : null}
            {times.rests.medianMs !== null ? (
              <ListRow
                title="Descanso entre series"
                subtitle={
                  <AppText variant="secondary">
                    {[`Mediana de ${formatNumber(times.rests.count, 0)}`, times.rests.overPlanMs !== null ? formatOverPlan(times.rests.overPlanMs) : null]
                      .filter(Boolean)
                      .join(' · ')}
                  </AppText>
                }
                right={formatRest(times.rests.medianMs)}
              />
            ) : null}
          </ListGroup>
          {times.since ? <AppText variant="caption">{`Descansos y calentamiento desde el ${formatRecordDate(times.since, today)}`}</AppText> : null}
        </Section>
      ) : null}

      <WalkSections walks={walks} today={today} />
    </Screen>
  );
}
