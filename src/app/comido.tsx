import { router } from 'expo-router';
import { Platform, SectionList, StyleSheet, View } from 'react-native';
import { Divider, EmptyState, Figure, ListRow, Loading, SectionLabel } from '@/components/ui';
import { eatenDays } from '@/db/repositories/diet';
import { mealsCount } from '@/domain/diet';
import { formatNumber } from '@/domain/format';
import { capitalize, countOf, formatDayMonth, formatMonth, groupByMonth } from '@/domain/progress';
import { useLoader } from '@/hooks/data';
import { colors, radius, spacing } from '@/theme';

/**
 * «Lo comido» (1.6.4, PLAN.md §5), from Dieta → Hoy → «Días anteriores»: every day with something
 * ticked, the latest first and by month. A day opens as it was eaten (`/comido/[fecha]`).
 */
export default function EatenDaysScreen() {
  const { data } = useLoader((db) => eatenDays(db));
  if (!data) return <Loading />;

  const sections = groupByMonth(data, (d) => d.date).map((g, i) => ({
    key: g.month,
    title: formatMonth(g.month),
    count: countOf(g.items.length, 'día', 'días'),
    first: i === 0,
    data: g.items,
  }));

  return (
    <View style={styles.screen}>
      <SectionList
        sections={sections}
        keyExtractor={(d) => d.date}
        renderSectionHeader={({ section }) => (
          <View style={[styles.monthHeader, section.first && { paddingTop: 0 }]}>
            <SectionLabel right={section.count}>{section.title}</SectionLabel>
          </View>
        )}
        renderItem={({ item, index, section }) => (
          <View style={[styles.groupRow, index === 0 && styles.groupTop, index === section.data.length - 1 && styles.groupBottom]}>
            <ListRow
              title={capitalize(formatDayMonth(item.date))}
              right={<Figure value={formatNumber(item.macros.kcal, 0)} unit="kcal" caption={mealsCount(item.meals)} />}
              onPress={() => router.push(`/comido/${item.date}`)}
            />
          </View>
        )}
        ItemSeparatorComponent={RowSeparator}
        ListEmptyComponent={
          <EmptyState icon="silverware-clean" title="Sin días todavía" text="Aquí verás lo que marques cada día en Dieta." />
        }
        stickySectionHeadersEnabled={false}
        initialNumToRender={20}
        contentContainerStyle={styles.list}
        // iOS (1.6.1): clear of the see-through header.
        contentInsetAdjustmentBehavior={Platform.OS === 'ios' ? 'automatic' : undefined}
      />
    </View>
  );
}

function RowSeparator() {
  return (
    <View style={styles.separatorBox}>
      <Divider inset={spacing.lg} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  list: { flexGrow: 1, paddingHorizontal: spacing.lg, paddingTop: spacing.md, paddingBottom: spacing.xxl },
  monthHeader: { paddingTop: spacing.xl, paddingBottom: spacing.sm },
  groupRow: { backgroundColor: colors.card, overflow: 'hidden' },
  groupTop: { borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg },
  groupBottom: { borderBottomLeftRadius: radius.lg, borderBottomRightRadius: radius.lg },
  separatorBox: { backgroundColor: colors.card },
});
