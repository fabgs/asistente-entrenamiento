import { useEffect, useRef, type ReactElement } from 'react';
import { FlatList, Platform, StyleSheet, View } from 'react-native';
import { Divider, ExerciseIcon, ListRow, PinnedTop } from '@/components/ui';
import type { Exercise } from '@/db/repositories/exercises';
import { useKeyboardSpace } from '@/hooks/keyboard';
import { normalizeForSearch } from '@/domain/format';
import { muscleLabel, type ExerciseMuscles } from '@/domain/muscles';
import { cardOutline, colors, radius, spacing } from '@/theme';

const IOS = Platform.OS === 'ios';

/**
 * Alphabetical without minding accents (SQLite's NOCASE would put "Á" after "Z"). Done once when the
 * list loads, with each name folded once: with hundreds, sorting on every keystroke would show.
 */
export function sortByName(exercises: Exercise[]): Exercise[] {
  return exercises
    .map((exercise) => ({ key: normalizeForSearch(exercise.name), exercise }))
    .sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0))
    .map(({ exercise }) => exercise);
}

/**
 * The exercises of a catalog screen: each with the icon of its movement and its main muscles
 * underneath. It is the whole screen (it scrolls, so it replaces `Screen`) and draws only the rows
 * in view: with the big catalog (1.8.0) there are hundreds. The rows look like one `Card flush`.
 * `header` (the search field) stays above the list (1.8.7; until then it scrolled away with it) and
 * `footer` scrolls with it; `empty` shows when there is none. They are elements, not components, so
 * typing in the search field never remounts it. `scrollKey` is what is searched: when it changes the
 * list goes back to its start, where the first results are.
 */
export function ExerciseList({
  exercises,
  muscles,
  onPress,
  header,
  scrollKey,
  footer,
  empty,
}: {
  exercises: Exercise[];
  muscles: Map<number, ExerciseMuscles>;
  onPress: (exercise: Exercise) => void;
  header: ReactElement;
  scrollKey: string;
  footer?: ReactElement | null;
  empty: ReactElement;
}) {
  const last = exercises.length - 1;
  // iOS draws the keyboard over the list: without room after them, its last rows cannot be reached.
  const keyboardSpace = useKeyboardSpace();
  const list = useRef<FlatList<Exercise>>(null);
  const lastKey = useRef(scrollKey);
  useEffect(() => {
    if (lastKey.current === scrollKey) return;
    lastKey.current = scrollKey;
    list.current?.scrollToOffset({ offset: 0, animated: false });
  }, [scrollKey]);
  return (
    <View style={styles.list}>
      <PinnedTop>{header}</PinnedTop>
      <FlatList
        ref={list}
        style={styles.list}
        contentContainerStyle={keyboardSpace > 0 ? [styles.content, { paddingBottom: spacing.xxl + keyboardSpace }] : styles.content}
        data={exercises}
        keyExtractor={(exercise) => String(exercise.id)}
        keyboardShouldPersistTaps="handled"
        contentInsetAdjustmentBehavior={IOS ? 'automatic' : undefined}
        initialNumToRender={14}
        ListFooterComponent={footer ?? undefined}
        ListFooterComponentStyle={footer ? styles.footer : undefined}
        ListEmptyComponent={empty}
        renderItem={({ item, index }) => {
          const own = muscles.get(item.id);
          return (
            <View style={[styles.row, index === 0 && styles.first, index === last && styles.last]}>
              {index > 0 ? <Divider inset={72} /> : null}
              <ListRow
                onPress={() => onPress(item)}
                left={<ExerciseIcon muscles={own} />}
                title={item.name}
                subtitle={own?.primary.length ? own.primary.map(muscleLabel).join(', ') : 'Sin músculos'}
              />
            </View>
          );
        }}
      />
    </View>
  );
}

// The outline of a card (light theme only), split among the rows: sides on all, top and bottom on the ends.
const outline = typeof cardOutline.borderWidth === 'number' ? cardOutline.borderWidth : 0;

const styles = StyleSheet.create({
  list: { flex: 1, backgroundColor: colors.bg },
  // As `Screen`: on iOS content that grows to the screen would scroll under the see-through header.
  content: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.xxl,
    backgroundColor: colors.bg,
    flexGrow: IOS ? 0 : 1,
  },
  footer: { marginTop: spacing.xl },
  row: {
    backgroundColor: colors.card,
    overflow: 'hidden',
    borderColor: cardOutline.borderColor,
    borderLeftWidth: outline,
    borderRightWidth: outline,
  },
  first: { borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, borderTopWidth: outline },
  last: { borderBottomLeftRadius: radius.lg, borderBottomRightRadius: radius.lg, borderBottomWidth: outline },
});
