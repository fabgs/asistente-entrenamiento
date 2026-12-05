import { Pressable, StyleSheet, View } from 'react-native';
import { monthGrid } from '@/domain/calendar';
import { formatLongDate } from '@/domain/format';
import { formatMonth } from '@/domain/progress';
import { ISO_WEEKDAYS, isoWeekdayOf, parseLocalDate, WEEKDAY_NAMES } from '@/domain/schedule';
import type { IsoWeekday } from '@/domain/types';
import { colors, radius, spacing } from '@/theme';
import { AppText, Card, Icon, IconButton, type IconName } from './ui';

/** What a day of the calendar says: the icon of its workout and whether it had cardio. */
export interface DayMark {
  /** The kind of its workout (the first one's); null on a day without one. */
  icon: IconName | null;
  cardio: boolean;
  /** For the screen reader: «Torso y cardio». */
  spoken: string;
}

export interface LegendItem {
  icon: IconName;
  label: string;
}

const DAY_LETTER: Record<IsoWeekday, string> = { 1: 'L', 2: 'M', 3: 'X', 4: 'J', 5: 'V', 6: 'S', 7: 'D' };
const ICON = 20;
const DOT = 5;

/**
 * A month of Historial as a calendar (1.6.4, PLAN.md §6.6): Monday first, one cell per day with the
 * icon of what was trained and a dot for cardio. Only what was done: nothing planned, nothing missed.
 * Tapping a day chooses it; the screen lists it underneath.
 */
export function MonthCalendar({
  month,
  today,
  selected,
  marks,
  summary,
  legend,
  onSelect,
  onMonth,
  canGoBack,
  canGoForward,
}: {
  month: string;
  today: string;
  selected: string | null;
  marks: ReadonlyMap<string, DayMark>;
  /** Under the name of the month: «16 entrenos». */
  summary: string;
  /** The icons this month uses, named; with `cardio`, the dot too. */
  legend: { kinds: LegendItem[]; cardio: boolean };
  onSelect: (date: string) => void;
  onMonth: (delta: -1 | 1) => void;
  canGoBack: boolean;
  canGoForward: boolean;
}) {
  return (
    <Card style={styles.card}>
      <View style={styles.head}>
        <IconButton icon="chevron-left" label="Mes anterior" onPress={() => onMonth(-1)} disabled={!canGoBack} />
        <View style={styles.title} accessible accessibilityRole="header" accessibilityLabel={`${formatMonth(month)}, ${summary}`}>
          <AppText variant="heading">{formatMonth(month)}</AppText>
          <AppText variant="caption">{summary}</AppText>
        </View>
        <IconButton icon="chevron-right" label="Mes siguiente" onPress={() => onMonth(1)} disabled={!canGoForward} />
      </View>

      <View style={styles.week} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        {ISO_WEEKDAYS.map((day) => (
          <AppText key={day} variant="label" style={styles.letter}>
            {DAY_LETTER[day]}
          </AppText>
        ))}
      </View>

      {monthGrid(month).map((week, i) => (
        <View key={i} style={styles.week}>
          {week.map((date, j) =>
            date ? (
              <DayCell
                key={date}
                date={date}
                mark={marks.get(date)}
                today={date === today}
                selected={date === selected}
                future={date > today}
                onPress={() => onSelect(date)}
              />
            ) : (
              <View key={`gap${j}`} style={styles.cell} />
            ),
          )}
        </View>
      ))}

      {legend.kinds.length > 0 || legend.cardio ? (
        <View style={styles.legend}>
          {legend.kinds.map((item) => (
            <View key={item.label} style={styles.legendItem}>
              <Icon name={item.icon} size={16} color={colors.muted} />
              <AppText variant="caption">{item.label}</AppText>
            </View>
          ))}
          {legend.cardio ? (
            <View style={styles.legendItem}>
              <View style={styles.dot} />
              <AppText variant="caption">Cardio</AppText>
            </View>
          ) : null}
        </View>
      ) : null}
    </Card>
  );
}

function DayCell({
  date,
  mark,
  today,
  selected,
  future,
  onPress,
}: {
  date: string;
  mark: DayMark | undefined;
  today: boolean;
  selected: boolean;
  future: boolean;
  onPress: () => void;
}) {
  const day = parseLocalDate(date);
  const weekday = WEEKDAY_NAMES[isoWeekdayOf(day)];
  return (
    <Pressable
      onPress={onPress}
      disabled={future}
      android_ripple={{ color: colors.pressed }}
      accessibilityRole="button"
      accessibilityState={{ selected, disabled: future }}
      accessibilityLabel={`${formatLongDate(day)}${today ? ', hoy' : ''}: ${mark?.spoken || 'nada'}`}
      accessibilityHint={future ? undefined : `Muestra lo del ${weekday.toLowerCase()}`}
      style={[styles.cell, selected && styles.selected]}>
      <AppText
        variant="label"
        weight={today ? '600' : '500'}
        tabular
        style={{ color: future ? colors.disabledText : today ? colors.primary : colors.text }}>
        {day.getDate()}
      </AppText>
      <View style={styles.icon}>{mark?.icon ? <Icon name={mark.icon} size={ICON} color={colors.text} /> : null}</View>
      <View style={[styles.dot, !mark?.cardio && styles.noDot]} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.xs, paddingHorizontal: spacing.sm, paddingVertical: spacing.sm },
  head: { flexDirection: 'row', alignItems: 'center' },
  title: { flex: 1, alignItems: 'center' },
  week: { flexDirection: 'row' },
  letter: { flex: 1, textAlign: 'center', color: colors.muted, paddingVertical: spacing.xs },
  cell: { flex: 1, alignItems: 'center', gap: 2, paddingVertical: spacing.xs + 2, borderRadius: radius.md, overflow: 'hidden' },
  selected: { backgroundColor: colors.primaryTint },
  icon: { width: ICON, height: ICON, alignItems: 'center', justifyContent: 'center' },
  dot: { width: DOT, height: DOT, borderRadius: DOT / 2, backgroundColor: colors.muted },
  noDot: { backgroundColor: 'transparent' },
  legend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    columnGap: spacing.md,
    rowGap: spacing.xs,
    paddingTop: spacing.sm,
    paddingHorizontal: spacing.sm,
  },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
});
