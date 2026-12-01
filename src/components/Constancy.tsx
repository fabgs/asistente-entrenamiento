import { StyleSheet, View } from 'react-native';
import { formatNumber } from '@/domain/format';
import type { WeekRange } from '@/domain/muscles';
import { colors, radius, spacing } from '@/theme';
import { HEAT } from './BodyMap';
import { AppText } from './ui';

/**
 * Constancia (1.6.0, PLAN.md §6.9): one bar per week, the whole weeks and this one still going (in a
 * lighter tone), with the plan as a line across, as the mark of the bars of Músculos. Only to read.
 */
export function WeeklyBars({
  values,
  weeks,
  planned,
  height = 88,
}: {
  values: readonly number[];
  weeks: readonly WeekRange[];
  planned: number;
  height?: number;
}) {
  const top = Math.max(planned * 1.25, ...values, 1);
  const y = (v: number) => (Math.min(v, top) / top) * height;
  const whole = weeks.filter((w) => !w.current).length;
  const spoken =
    `Series por semana, de la más antigua a esta: ${values.map((v) => formatNumber(v, 1)).join(', ')}` +
    (planned > 0 ? `. Tu plan: ${formatNumber(planned, 1)}` : '');
  return (
    <View accessible accessibilityLabel={spoken} style={styles.wrap}>
      <View style={[styles.plot, { height }]}>
        {values.map((v, i) => (
          <View key={weeks[i]?.from ?? i} style={styles.column}>
            <View
              style={[
                styles.bar,
                { height: v > 0 ? Math.max(3, y(v)) : 0, backgroundColor: weeks[i]?.current ? HEAT[2] : HEAT[3] },
              ]}
            />
          </View>
        ))}
        {planned > 0 ? <View style={[styles.plan, { bottom: y(planned) - 1 }]} /> : null}
      </View>
      <View style={styles.labels}>
        <AppText variant="caption">{whole > 0 ? `Hace ${whole} ${whole === 1 ? 'semana' : 'semanas'}` : ''}</AppText>
        <AppText variant="caption">Esta</AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.xs },
  plot: { flexDirection: 'row', alignItems: 'stretch', gap: 6 },
  column: { flex: 1, justifyContent: 'flex-end', backgroundColor: colors.cardAlt, borderRadius: radius.xs, overflow: 'hidden' },
  bar: { width: '100%', borderRadius: radius.xs },
  plan: { position: 'absolute', left: -2, right: -2, height: 2, backgroundColor: colors.text },
  labels: { flexDirection: 'row', justifyContent: 'space-between' },
});
