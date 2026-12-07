import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { colors, radius, spacing, type } from '@/theme';
import { Icon, type IconName } from './ui';

/**
 * Search box: magnifier inside, no label, and a cross to empty it. With `onSubmit` it is a box to add
 * by name («Añadir a la lista», 1.8.4): the keyboard's key sends what is written and stays up for
 * the next one.
 */
export function SearchField({
  value,
  onChangeText,
  placeholder = 'Buscar ejercicio',
  icon = 'magnify',
  onSubmit,
  maxLength,
}: {
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  icon?: IconName;
  onSubmit?: () => void;
  maxLength?: number;
}) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={[styles.search, focused && styles.searchFocused]}>
      <Icon name={icon} size={20} color={colors.muted} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        placeholder={placeholder}
        placeholderTextColor={colors.muted}
        accessibilityLabel={placeholder}
        autoCorrect={false}
        autoCapitalize={onSubmit ? 'sentences' : undefined}
        returnKeyType={onSubmit ? 'done' : 'search'}
        submitBehavior={onSubmit ? 'submit' : undefined}
        onSubmitEditing={onSubmit}
        maxLength={maxLength}
        style={styles.searchInput}
      />
      {value ? (
        <Pressable
          onPress={() => onChangeText('')}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel={onSubmit ? 'Borrar lo escrito' : 'Vaciar la búsqueda'}>
          <Icon name="close" size={20} color={colors.muted} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 56,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.cardAlt,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
  },
  searchFocused: { borderWidth: 2, borderColor: colors.primary, margin: -1 },
  searchInput: { ...type.body, flex: 1, color: colors.text, paddingVertical: spacing.sm },
});
