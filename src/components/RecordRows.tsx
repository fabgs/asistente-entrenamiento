import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { AppText, ExerciseIcon, Figure, ListGroup, ListRow, ROW_ICON_INSET, Section } from '@/components/ui';
import type { ExerciseRecordRow } from '@/db/repositories/records';
import { formatClock, formatNumber } from '@/domain/format';
import type { ExerciseMuscles } from '@/domain/muscles';
import { countOf } from '@/domain/progress';
import { formatRecordDate, recordReading, type WalkRecords } from '@/domain/records';

/**
 * One row per exercise with its best set; each opens its progress. In Récords («Últimos récords»),
 * in the list of Progreso and in the screen of a year (PLAN.md §6.6).
 */
export function ExerciseRecords({
  rows,
  muscles,
  today,
  children,
}: {
  rows: ExerciseRecordRow[];
  muscles: Map<number, ExerciseMuscles>;
  today: string;
  children?: ReactNode;
}) {
  return (
    <ListGroup inset={ROW_ICON_INSET}>
      {rows.map((row) => {
        const { figure, subtitle } = recordReading({ ...row, bodyweight: row.type === 'bodyweight' }, today);
        return (
          <ListRow
            key={row.exerciseId}
            left={<ExerciseIcon muscles={muscles.get(row.exerciseId)} />}
            title={row.name}
            subtitle={
              // «8 reps · 12 mar 2025 · ahora lastre 15 kg · Importado» does not fit in one line (three with the large font).
              subtitle ? (
                <AppText variant="secondary" numberOfLines={3}>
                  {subtitle}
                </AppText>
              ) : undefined
            }
            right={<Figure {...figure} />}
            onPress={() => router.push(`/progreso/${row.exerciseId}`)}
          />
        );
      })}
      {children}
    </ListGroup>
  );
}

/** A section per activity with GPS: its total, its longest walk and its best kilometre. */
export function WalkSections({ walks, today }: { walks: WalkRecords[]; today: string }) {
  return (
    <>
      {walks.map((walk) => (
        <Section key={walk.name + walk.since} label={walk.name}>
          <ListGroup>
            <ListRow
              title="Total"
              subtitle={`${countOf(walk.count, 'vez', 'veces')} desde el ${formatRecordDate(walk.since, today)}`}
              right={<Figure value={formatNumber(walk.totalM / 1000, 1)} unit="km" />}
            />
            {walk.longest ? (
              <ListRow
                title="Más larga"
                subtitle={formatRecordDate(walk.longest.date, today)}
                right={<Figure value={formatNumber(walk.longest.distanceM / 1000, 1)} unit="km" />}
                onPress={() => router.push(`/cardio-sesion/${walk.longest!.sessionId}`)}
              />
            ) : null}
            {walk.bestKm ? (
              <ListRow
                title="Mejor km"
                subtitle={formatRecordDate(walk.bestKm.date, today)}
                right={<Figure value={formatClock(Math.round(walk.bestKm.seconds) * 1000)} unit="/km" />}
                onPress={() => router.push(`/cardio-sesion/${walk.bestKm!.sessionId}`)}
              />
            ) : null}
          </ListGroup>
        </Section>
      ))}
    </>
  );
}
