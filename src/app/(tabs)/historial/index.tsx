import { router, useNavigation } from 'expo-router';
import { useLayoutEffect, useMemo, useState } from 'react';
import { Platform, SectionList, StyleSheet, View } from 'react-native';
import { MonthCalendar, type DayMark, type LegendItem } from '@/components/MonthCalendar';
import { RouteRowThumbnail } from '@/components/RouteMap';
import {
  AppText,
  Button,
  Divider,
  EmptyState,
  ExerciseIcon,
  Figure,
  ListGroup,
  ListRow,
  Loading,
  ROW_ICON_INSET,
  RowIcon,
  SectionLabel,
  Segmented,
  SubtitleLines,
  TabHeaderButton,
  WORKOUT_KIND_ICON,
  cardioIcon,
  workoutIcon,
} from '@/components/ui';
import {
  cardioEntries,
  exercisesWithHistory,
  workoutHistory,
  type CardioEntry,
  type ExerciseOverview,
} from '@/db/repositories/progress';
import { eatenByDate } from '@/db/repositories/diet';
import { allExerciseMuscles, sessionKinds } from '@/db/repositories/muscles';
import { routeCount } from '@/db/repositories/routes';
import type { SessionSummaryRow } from '@/db/repositories/sessions';
import { formatClock, formatDuration, formatKg, formatMetres, formatShortDate, formatSprintTime, formatTimeOfDay, NBSP, workoutTitle } from '@/domain/format';
import { dayToOpen, monthOf, monthRange, shiftMonth } from '@/domain/calendar';
import { eatenLine } from '@/domain/diet';
import { decodeRoute } from '@/domain/gps';
import type { ExerciseMuscles } from '@/domain/muscles';
import { capitalize, countOf, formatDayMonth, formatDayTitle, formatMonth, groupByMonth, splitUnit } from '@/domain/progress';
import { localDateString } from '@/domain/schedule';
import { WORKOUT_KIND_LABEL, type WorkoutKind } from '@/domain/workoutKind';
import { useLoader } from '@/hooks/data';
import { colors, radius, spacing } from '@/theme';

type HistoryView = 'entrenos' | 'ejercicios' | 'cardio';

const VIEWS: { value: HistoryView; label: string }[] = [
  { value: 'entrenos', label: 'Entrenos' },
  { value: 'ejercicios', label: 'Ejercicios' },
  { value: 'cardio', label: 'Cardio' },
];

// Remembered while the app is open: History opens on the last view used.
let lastView: HistoryView = 'entrenos';
// And as a list or as a calendar (1.6.4).
let lastCalendar = false;

/** What was ticked as eaten on a day: its row in the calendar. */
interface EatenDay {
  kcal: number;
  meals: number;
}

type Item =
  | { kind: 'workout'; key: string; session: SessionSummaryRow; type: WorkoutKind | undefined }
  | { kind: 'exercise'; key: string; exercise: ExerciseOverview; muscles: ExerciseMuscles | undefined }
  | { kind: 'cardio'; key: string; entry: CardioEntry }
  | { kind: 'diet'; key: string; date: string; eaten: EatenDay };

interface MonthSection {
  key: string;
  title: string;
  count: string;
  first: boolean;
  data: Item[];
}

interface HistoryData {
  workouts: SessionSummaryRow[];
  exercises: ExerciseOverview[];
  muscles: Map<number, ExerciseMuscles>;
  /** What each workout trained: its icon (1.6.4). */
  kinds: Map<number, WorkoutKind>;
  cardio: CardioEntry[];
  routes: number;
  /** What was ticked as eaten each day, for the day chosen in the calendar. */
  eaten: Map<string, EatenDay>;
  today: string;
}

const KIND_ORDER: WorkoutKind[] = ['push', 'pull', 'upper', 'legs', 'full', 'core'];

/** Everything recorded, by day: what the calendar marks and lists (1.6.4). */
function byDay(data: HistoryData) {
  const workouts = new Map<string, SessionSummaryRow[]>();
  // The list is the latest first; a day reads in the order it happened.
  for (const session of [...data.workouts].reverse()) workouts.set(session.date, [...(workouts.get(session.date) ?? []), session]);
  const cardio = new Map<string, CardioEntry[]>();
  for (const entry of [...data.cardio].reverse()) cardio.set(entry.date, [...(cardio.get(entry.date) ?? []), entry]);
  const marks = new Map<string, DayMark>();
  for (const date of new Set([...workouts.keys(), ...cardio.keys()])) {
    const sessions = workouts.get(date) ?? [];
    const kind = sessions.length > 0 ? data.kinds.get(sessions[0].id) : undefined;
    const said = [sessions.length > 0 ? (kind ? WORKOUT_KIND_LABEL[kind] : 'Entreno') : null, cardio.has(date) ? 'cardio' : null].filter(Boolean);
    marks.set(date, { icon: sessions.length > 0 ? workoutIcon(kind) : null, cardio: cardio.has(date), spoken: said.join(' y ') });
  }
  return { workouts, cardio, marks, recorded: [...marks.keys(), ...data.eaten.keys()] };
}

/** The day chosen in the calendar as one section: its workouts, its cardio and what was eaten. */
function daySection(day: string, data: HistoryData, days: ReturnType<typeof byDay>): MonthSection {
  const eaten = data.eaten.get(day);
  return {
    key: day,
    title: formatDayTitle(day),
    count: day === data.today ? 'Hoy' : '',
    first: false,
    data: [
      ...(days.workouts.get(day) ?? []).map((s): Item => ({ kind: 'workout', key: `w${s.id}`, session: s, type: data.kinds.get(s.id) })),
      ...(days.cardio.get(day) ?? []).map((c): Item => ({ kind: 'cardio', key: c.key, entry: c })),
      ...(eaten ? [{ kind: 'diet', key: `d${day}`, date: day, eaten } satisfies Item] : []),
    ],
  };
}

/** The icons the month uses, named under the grid: they are new, and small. */
function monthLegend(month: string, data: HistoryData, days: ReturnType<typeof byDay>): { kinds: LegendItem[]; cardio: boolean } {
  const kinds = new Set<WorkoutKind>();
  let plain = false;
  for (const [date, sessions] of days.workouts) {
    if (monthOf(date) !== month) continue;
    const kind = data.kinds.get(sessions[0].id);
    if (kind) kinds.add(kind);
    else plain = true;
  }
  return {
    kinds: [
      ...KIND_ORDER.filter((k) => kinds.has(k)).map((k) => ({ icon: WORKOUT_KIND_ICON[k], label: WORKOUT_KIND_LABEL[k] })),
      ...(plain ? [{ icon: workoutIcon(null), label: 'Entreno' }] : []),
    ],
    cardio: [...days.cardio.keys()].some((date) => monthOf(date) === month),
  };
}

/** One section per month, newest first, with how many items it holds («12 entrenos»). */
function monthSections<T>(
  items: T[],
  dateOf: (item: T) => string,
  toItem: (item: T) => Item,
  noun: [string, string],
): MonthSection[] {
  return groupByMonth(items, dateOf).map((group, i) => ({
    key: group.month,
    title: formatMonth(group.month),
    count: countOf(group.items.length, ...noun),
    first: i === 0,
    data: group.items.map(toItem),
  }));
}

function sectionsFor(view: HistoryView, data: HistoryData): MonthSection[] {
  switch (view) {
    case 'entrenos':
      return monthSections(
        data.workouts,
        (s) => s.date,
        (s) => ({ kind: 'workout', key: `w${s.id}`, session: s, type: data.kinds.get(s.id) }),
        ['entreno', 'entrenos'],
      );
    case 'ejercicios':
      // An exercise goes in the month it was last done.
      return monthSections(
        data.exercises,
        (e) => e.lastDate,
        (e) => ({ kind: 'exercise', key: `e${e.id}`, exercise: e, muscles: data.muscles.get(e.id) }),
        ['ejercicio', 'ejercicios'],
      );
    case 'cardio':
      return monthSections(data.cardio, (c) => c.date, (c) => ({ kind: 'cardio', key: c.key, entry: c }), ['sesión', 'sesiones']);
  }
}

const EMPTY: Record<HistoryView, { title: string; text: string }> = {
  entrenos: { title: 'Sin entrenos todavía', text: 'Aquí verás cada entreno que termines.' },
  ejercicios: { title: 'Sin ejercicios todavía', text: 'Aquí verás cómo progresas en cada ejercicio que entrenes.' },
  cardio: { title: 'Sin cardio todavía', text: 'Aquí verás tus caminatas y el cardio que marques en Hoy.' },
};

/**
 * Entrenos · Ejercicios · Cardio, each as rows grouped by month (PLAN.md §6.6). The button of the
 * header turns it into a calendar (1.6.4): a month with what was done each day and, under it, the day
 * chosen. The calendar has workouts and cardio together, so the three views give way to it.
 */
export default function HistoryScreen() {
  const navigation = useNavigation();
  const [view, setViewState] = useState<HistoryView>(lastView);
  const [calendar, setCalendarState] = useState(lastCalendar);
  // The month on view and its day chosen; null until a month is chosen: this one, on today.
  const [chosen, setChosen] = useState<{ month: string; day: string | null } | null>(null);
  const { data } = useLoader(async (db): Promise<HistoryData> => {
    const muscles = await allExerciseMuscles(db);
    const eaten = await eatenByDate(db, '0000-01-01', '9999-12-31');
    return {
      workouts: await workoutHistory(db),
      exercises: await exercisesWithHistory(db),
      muscles,
      kinds: await sessionKinds(db, muscles),
      cardio: await cardioEntries(db),
      routes: await routeCount(db),
      eaten: new Map([...eaten].map(([date, day]) => [date, { kcal: day.macros.kcal, meals: day.meals }])),
      today: localDateString(new Date()),
    };
  });
  const days = useMemo(() => (data ? byDay(data) : null), [data]);

  const setView = (next: HistoryView) => {
    lastView = next;
    setViewState(next);
  };

  // Set before the first frame, as every header (1.6.3).
  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <TabHeaderButton
          icon={calendar ? 'format-list-bulleted' : 'calendar-month-outline'}
          label={calendar ? 'Ver como lista' : 'Ver como calendario'}
          onPress={() => {
            lastCalendar = !calendar;
            setCalendarState(!calendar);
          }}
        />
      ),
    });
  }, [navigation, calendar]);

  if (!data || !days) return <Loading />;

  const month = chosen?.month ?? monthOf(data.today);
  const day = chosen ? chosen.day : data.today;
  const range = monthRange(days.recorded, data.today);
  const showMonth = (next: string) => setChosen({ month: next, day: dayToOpen(next, data.today, days.recorded) });
  const monthWorkouts = data.workouts.filter((s) => monthOf(s.date) === month).length;
  const sections = calendar ? (day ? [daySection(day, data, days)] : []) : sectionsFor(view, data);

  return (
    <View style={styles.screen}>
      <SectionList
        key={calendar ? 'calendar' : view}
        sections={sections}
        keyExtractor={(item) => item.key}
        renderSectionHeader={({ section }) => (
          <View style={[styles.monthHeader, section.first && { paddingTop: 0 }]}>
            <SectionLabel right={section.count}>{section.title}</SectionLabel>
          </View>
        )}
        renderItem={({ item, index, section }) => (
          <View style={[styles.groupRow, index === 0 && styles.groupTop, index === section.data.length - 1 && styles.groupBottom]}>
            <HistoryRow item={item} />
          </View>
        )}
        ItemSeparatorComponent={RowSeparator}
        // In the list (1.6.1): on iOS everything scrolls under the see-through header.
        ListHeaderComponent={
          calendar ? (
            <MonthCalendar
              month={month}
              today={data.today}
              selected={day}
              marks={days.marks}
              summary={monthWorkouts > 0 ? countOf(monthWorkouts, 'entreno', 'entrenos') : 'Sin entrenos'}
              legend={monthLegend(month, data, days)}
              onSelect={(date) => setChosen({ month, day: date })}
              onMonth={(delta) => showMonth(shiftMonth(month, delta))}
              canGoBack={month > range.first}
              canGoForward={month < range.last}
            />
          ) : (
            <>
              <View style={styles.top}>
                <Segmented options={VIEWS} value={view} onChange={setView} />
              </View>
              {/* Mis rutas lives with the walks, from the first one or the first route (PLAN.md §6.8). */}
              {view === 'cardio' && (data.routes > 0 || data.cardio.some((c) => c.kind === 'gps')) ? <RoutesRow count={data.routes} /> : null}
            </>
          )
        }
        // A day of the calendar with nothing says so under its name.
        renderSectionFooter={({ section }) =>
          section.data.length === 0 ? (
            <AppText variant="muted" style={styles.nothing}>
              Nada este día
            </AppText>
          ) : null
        }
        ListEmptyComponent={
          calendar ? undefined : (
            <View style={styles.emptyBox}>
              <View style={{ flex: 1 }} />
              <EmptyState
                icon="history"
                title={EMPTY[view].title}
                text={EMPTY[view].text}
                action={<Button kind="secondary" title="Ir a Hoy" onPress={() => router.navigate('/')} />}
              />
              <View style={{ flex: 2 }} />
            </View>
          )
        }
        stickySectionHeadersEnabled={false}
        initialNumToRender={12}
        contentContainerStyle={styles.list}
        contentInsetAdjustmentBehavior={Platform.OS === 'ios' ? 'automatic' : undefined}
      />
    </View>
  );
}

function HistoryRow({ item }: { item: Item }) {
  switch (item.kind) {
    case 'workout':
      return <WorkoutRow session={item.session} type={item.type} />;
    case 'exercise':
      return <ExerciseRow exercise={item.exercise} muscles={item.muscles} />;
    case 'cardio':
      return <CardioRow entry={item.entry} />;
    case 'diet':
      return (
        <ListRow
          title="Dieta"
          subtitle={eatenLine(item.eaten)}
          left={<RowIcon name="silverware-fork-knife" />}
          onPress={() => router.push(`/comido/${item.date}`)}
        />
      );
  }
}

const dayOf = (iso: string) => capitalize(formatDayMonth(iso));

function WorkoutRow({ session, type }: { session: SessionSummaryRow; type: WorkoutKind | undefined }) {
  const facts = [
    dayOf(session.date),
    countOf(session.setCount, 'serie', 'series'),
    session.finishedAt !== null && !session.imported ? formatDuration(session.finishedAt - session.startedAt) : null,
    // In the subtitle, not as a tag on the right: there it left the long routine names unreadable.
    session.imported ? 'Importado' : null,
    session.routineId === null ? 'Suelto' : null,
  ]
    .filter(Boolean)
    .join(' · ');
  // A title of your own keeps the routine underneath, so you still know which one it was. Not for
  // an imported one: its routine is just where the old notes are kept («Importado» says enough).
  const routine =
    !session.imported && session.title && session.routineName && session.title !== session.routineName ? session.routineName : null;
  // One line: routine names are long, and two-line rows would leave only five entrenos on screen.
  return (
    <ListRow
      title={workoutTitle(session)}
      titleLines={1}
      subtitle={routine ? <SubtitleLines lines={[facts, routine]} /> : facts}
      left={<RowIcon name={workoutIcon(type)} />}
      onPress={() => router.push(`/workout/resumen/${session.id}`)}
    />
  );
}

function ExerciseRow({ exercise, muscles }: { exercise: ExerciseOverview; muscles: ExerciseMuscles | undefined }) {
  return (
    <ListRow
      left={<ExerciseIcon muscles={muscles} />}
      title={exercise.name}
      subtitle={`${countOf(exercise.sessions, 'sesión', 'sesiones')} · ${formatShortDate(exercise.lastDate)}`}
      right={exercise.topWeightKg ? <TextFigure text={formatKg(exercise.topWeightKg)} caption="máx." /> : undefined}
      onPress={() => router.push(`/progreso/${exercise.id}`)}
    />
  );
}

/** The way into Mis rutas, over the months of the cardio. */
function RoutesRow({ count }: { count: number }) {
  return (
    <View style={styles.routes}>
      <ListGroup inset={ROW_ICON_INSET}>
        <ListRow
          title="Mis rutas"
          subtitle={count === 0 ? 'Ninguna todavía' : undefined}
          left={<RowIcon name="map-marker-path" />}
          right={count > 0 ? String(count) : undefined}
          onPress={() => router.push('/mis-rutas')}
        />
      </ListGroup>
    </View>
  );
}

function CardioRow({ entry }: { entry: CardioEntry }) {
  // Decoded once per row, not on every render: a long walk is thousands of points.
  const segments = useMemo(() => decodeRoute(entry.route), [entry.route]);
  const thumbnail = segments.flat().length >= 2 ? segments : null;

  const day = dayOf(entry.date);
  if (entry.kind === 'check' || entry.sessionId === null) {
    return (
      <ListRow
        title={entry.name}
        subtitle={`${day} · ${entry.value ?? 'Hecho'}`}
        left={<RowIcon name={cardioIcon(entry.activity, 'check')} color={colors.muted} />}
      />
    );
  }
  const sessionId = entry.sessionId;
  const active = entry.activeMs ?? 0;
  return (
    <ListRow
      title={entry.name}
      subtitle={entry.startedAt !== null ? `${day} · ${formatTimeOfDay(entry.startedAt)}` : day}
      left={
        thumbnail ? (
          <RouteRowThumbnail segments={thumbnail} />
        ) : (
          <RowIcon name={cardioIcon(entry.activity, entry.kind)} />
        )
      }
      right={
        entry.sprint ? (
          // The best time, which is what counts; under it, how many (and over how many metres).
          entry.sprint.bestTimeMs !== null ? (
            <TextFigure
              text={formatSprintTime(entry.sprint.bestTimeMs)}
              caption={
                entry.sprint.straightM !== null
                  ? `${entry.sprint.count} × ${entry.sprint.straightM}${NBSP}m`
                  : countOf(entry.sprint.count, 'sprint', 'sprints')
              }
            />
          ) : (
            countOf(entry.sprint.count, 'sprint', 'sprints')
          )
        ) : entry.distanceM !== null ? (
          <TextFigure text={formatMetres(entry.distanceM)} caption={formatClock(active)} />
        ) : (
          formatDuration(active)
        )
      }
      onPress={() => router.push(`/cardio-sesion/${sessionId}`)}
    />
  );
}

/** A figure on the right of a row, with its unit smaller and a caption under it. */
/** A figure written as text («5,2 km»), split into value and unit for `Figure`. */
const TextFigure = ({ text, caption }: { text: string; caption: string }) => <Figure {...splitUnit(text)} caption={caption} />;

/** Hairline between rows, starting where the text of the row above starts. */
function RowSeparator({ leadingItem }: { leadingItem?: Item }) {
  return (
    <View style={styles.separatorBox}>
      <Divider inset={spacing.lg + leadingWidth(leadingItem)} />
    </View>
  );
}

/** RowIcon is a 40 dp circle; route thumbnails take the same width. */
const ROW_ICON_SIZE = 40;

const leadingWidth = (item: Item | undefined) => (!item || item.kind === 'exercise' ? 0 : ROW_ICON_SIZE + spacing.lg);

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  top: { paddingBottom: spacing.lg },
  list: { flexGrow: 1, paddingHorizontal: spacing.lg, paddingTop: spacing.md, paddingBottom: spacing.xxl },
  monthHeader: { paddingTop: spacing.xl, paddingBottom: spacing.sm },
  groupRow: { backgroundColor: colors.card, overflow: 'hidden' },
  groupTop: { borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg },
  groupBottom: { borderBottomLeftRadius: radius.lg, borderBottomRightRadius: radius.lg },
  separatorBox: { backgroundColor: colors.card },
  routes: { paddingBottom: spacing.xl },
  emptyBox: { flex: 1 },
  nothing: { paddingHorizontal: spacing.xs },
});
