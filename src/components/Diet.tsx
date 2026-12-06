import * as Haptics from 'expo-haptics';
import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { DietItem, DietLogEntry } from '@/db/repositories/diet';
import { formatNumber, NBSP } from '@/domain/format';
import { deviation, macrosFor, type Deviation, type FoodPer100g, type Macros, type NutritionTargets } from '@/domain/nutrition';
import { shoppingAmount, type ShoppingRow as ShoppingListRow } from '@/domain/shopping';
import type { IsoWeekday } from '@/domain/types';
import { colors, spacing } from '@/theme';
import { AppText, Button, Card, CheckMark, DayPicker, Divider, Figure, Icon, NumberRow, ProgressBar, SectionLabel, Value } from './ui';

export const itemMacros = (i: DietItem) => macrosFor(i, i.grams);

/** PLAN.md §5: green within 5 % of the target, amber within 10 %, red further; always with an icon. */
const DEVIATION_LOOK: Record<Deviation, { color: string; icon: 'check' | 'alert'; words: string }> = {
  ok: { color: colors.primary, icon: 'check', words: 'en el objetivo' },
  near: { color: colors.warning, icon: 'alert', words: 'cerca del objetivo' },
  off: { color: colors.danger, icon: 'alert', words: 'lejos del objetivo' },
};

const CELLS: { label: string; unit: string; of: (m: Macros) => number; target: (t: NutritionTargets) => number }[] = [
  { label: 'Calorías', unit: 'kcal', of: (m) => m.kcal, target: (t) => t.targetKcal },
  { label: 'Proteína', unit: 'g', of: (m) => m.protein, target: (t) => t.proteinG },
  { label: 'Grasa', unit: 'g', of: (m) => m.fat, target: (t) => t.fatG },
  { label: 'Hidratos', unit: 'g', of: (m) => m.carbs, target: (t) => t.carbsG },
];

/** Two rows of two cells in one card. Not two StatRow: each is a card of its own, and in the light mode drew its outline inside this one. */
function Grid({ cell }: { cell: (index: number) => ReactNode }) {
  return (
    <Card flush>
      <View style={styles.gridRow}>
        {cell(0)}
        <View style={styles.gridDivider} />
        {cell(1)}
      </View>
      <Divider />
      <View style={styles.gridRow}>
        {cell(2)}
        <View style={styles.gridDivider} />
        {cell(3)}
      </View>
    </Card>
  );
}

/** Calories and macros of a plan in a 2 × 2 grid, each against its target when the profile has one. */
export function PlanTotals({ totals, targets }: { totals: Macros; targets: NutritionTargets | null }) {
  return (
    <Grid
      cell={(i) => {
        const { label, unit, of, target } = CELLS[i];
        const goal = targets ? target(targets) : 0;
        const figure = formatNumber(of(totals), 0);
        if (!goal) return <Cell key={label} label={label} figure={figure} unit={unit} />;
        const look = DEVIATION_LOOK[deviation(of(totals), goal)];
        return (
          <Cell
            key={label}
            label={label}
            figure={figure}
            unit={unit}
            of={goal}
            progress={of(totals) / goal}
            color={look.color}
            icon={look.icon}
            spoken={`${label}: ${figure} de ${formatNumber(goal, 0)} ${unit}, ${look.words}`}
          />
        );
      }}
    />
  );
}

/**
 * What is ticked today against the plan of today: a count that fills up, not a verdict. A day gone
 * (1.6.4) is counted against the targets instead (`against`: what the screen reader says they are).
 */
export function EatenTotals({ eaten, planned, against = 'del plan' }: { eaten: Macros; planned: Macros; against?: string }) {
  return (
    <Grid
      cell={(i) => {
        const { label, unit, of } = CELLS[i];
        const figure = formatNumber(of(eaten), 0);
        const goal = of(planned);
        if (goal <= 0) return <Cell key={label} label={label} figure={figure} unit={unit} />;
        return (
          <Cell
            key={label}
            label={label}
            figure={figure}
            unit={unit}
            of={goal}
            progress={of(eaten) / goal}
            color={colors.primary}
            spoken={`${label}: ${figure} de ${formatNumber(goal, 0)} ${unit} ${against}`}
          />
        );
      }}
    />
  );
}

function Cell({
  label,
  figure,
  unit,
  of,
  progress,
  color,
  icon,
  spoken,
}: {
  label: string;
  figure: string;
  unit: string;
  of?: number;
  progress?: number;
  color?: string;
  icon?: 'check' | 'alert';
  spoken?: string;
}) {
  return (
    <View style={styles.cell} accessible={!!spoken} accessibilityLabel={spoken}>
      <AppText variant="label" numberOfLines={1}>
        {label}
      </AppText>
      <Value value={figure} unit={unit} size="metricSm" />
      {of !== undefined ? (
        <>
          <View style={styles.targetLine}>
            {icon ? <Icon name={icon} size={12} color={color} /> : null}
            <AppText variant="caption" tabular numberOfLines={1}>
              de {formatNumber(of, 0)}
            </AppText>
          </View>
          <View style={styles.meter}>
            <ProgressBar progress={progress ?? 0} color={color} />
          </View>
        </>
      ) : null}
    </View>
  );
}

/** A food of a meal of a plan: name, then grams and kcal in two right-aligned columns. Tapping it edits its grams. */
export function FoodRow({ item, onPress }: { item: DietItem; onPress: () => void }) {
  const grams = formatNumber(item.grams);
  const kcal = formatNumber(itemMacros(item).kcal, 0);
  return (
    <Pressable
      onPress={onPress}
      android_ripple={{ color: colors.pressed }}
      accessibilityRole="button"
      accessibilityLabel={`${item.foodName}, ${grams} gramos, ${kcal} kilocalorías`}
      style={styles.foodRow}>
      <FoodColumns name={item.foodName} food={item} grams={item.grams} />
    </Pressable>
  );
}

/**
 * The same food in today's list (1.5.1): the whole row ticks it as eaten. Held down, its grams of
 * today (1.5.4); eaten in other grams, it shows those and the plan's under its name.
 */
export function TickRow({
  item,
  eaten,
  eatenGrams,
  onToggle,
  onAmount,
}: {
  item: DietItem;
  eaten: boolean;
  /** The grams eaten today, when ticked. */
  eatenGrams?: number;
  onToggle: () => void;
  onAmount: () => void;
}) {
  const grams = eatenGrams ?? item.grams;
  const changed = eaten && grams !== item.grams;
  return (
    <Pressable
      onPress={() => {
        Haptics.selectionAsync();
        onToggle();
      }}
      onLongPress={() => {
        Haptics.selectionAsync();
        onAmount();
      }}
      android_ripple={{ color: colors.pressed }}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: eaten }}
      accessibilityLabel={`${item.foodName}, ${formatNumber(grams)} gramos${changed ? `, en el plan ${formatNumber(item.grams)}` : ''}`}
      accessibilityActions={[{ name: 'longpress', label: 'Cambiar la cantidad de hoy' }]}
      onAccessibilityAction={(e) => {
        if (e.nativeEvent.actionName === 'longpress') onAmount();
      }}
      style={styles.foodRow}>
      <View style={styles.tick}>
        <Tick done={eaten} />
      </View>
      <FoodColumns
        name={item.foodName}
        food={item}
        grams={grams}
        muted={eaten}
        note={changed ? `Plan: ${formatNumber(item.grams)}${NBSP}g` : undefined}
        onGrams={onAmount}
      />
    </Pressable>
  );
}

/**
 * A food of the shopping list (1.7.0): the whole row ticks it as bought. A square check, not the circle
 * of Hoy: on these same names the circle means «eaten». It stays where it is once ticked, so the next
 * one does not slide under the finger.
 */
export function ShoppingRow({ row, onToggle }: { row: ShoppingListRow; onToggle: () => void }) {
  const { value, unit } = shoppingAmount(row.grams);
  return (
    <Pressable
      onPress={() => {
        Haptics.selectionAsync();
        onToggle();
      }}
      android_ripple={{ color: colors.pressed }}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: row.bought }}
      accessibilityLabel={`${row.name}, ${value} ${unit === 'kg' ? 'kilos' : 'gramos'}`}
      style={styles.shoppingRow}>
      <View style={styles.shoppingCheck}>
        <CheckMark done={row.bought} />
      </View>
      <AppText variant="rowTitle" numberOfLines={2} style={[{ flex: 1 }, row.bought && { color: colors.muted }]}>
        {row.name}
      </AppText>
      <Figure value={value} unit={unit} />
    </Pressable>
  );
}

/** Something eaten today off the plan (1.5.4): eaten by definition; tapping it changes or removes it. */
export function ExtraRow({ entry, onPress }: { entry: DietLogEntry; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      android_ripple={{ color: colors.pressed }}
      accessibilityRole="button"
      accessibilityLabel={`${entry.foodName}, ${formatNumber(entry.grams)} gramos, fuera del plan`}
      accessibilityHint="Cambia la cantidad o quítalo"
      style={styles.foodRow}>
      <View style={styles.tick}>
        <Icon name="plus-circle" size={22} color={colors.primary} />
      </View>
      <FoodColumns name={entry.foodName} food={entry} grams={entry.grams} muted note="Fuera del plan" />
    </Pressable>
  );
}

/** Something eaten on a day gone (1.6.4, «Lo comido»): what and how much; tapping it corrects it. */
export function EatenRow({ entry, onPress }: { entry: DietLogEntry; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      android_ripple={{ color: colors.pressed }}
      accessibilityRole="button"
      accessibilityLabel={`${entry.foodName}, ${formatNumber(entry.grams)} gramos, ${formatNumber(macrosFor(entry, entry.grams).kcal, 0)} kilocalorías`}
      accessibilityHint="Cambia la cantidad o quítalo"
      style={styles.foodRow}>
      <FoodColumns name={entry.foodName} food={entry} grams={entry.grams} />
    </Pressable>
  );
}

/** «Añadir alimento» in today's list (1.5.4): as low as a food, its «+» where the circles go. */
export function AddFoodRow({ title, onPress }: { title: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} android_ripple={{ color: colors.pressed }} accessibilityRole="button" style={styles.foodRow}>
      <View style={styles.tick}>
        <Icon name="plus" size={22} color={colors.primary} />
      </View>
      <AppText variant="bodySm" weight="600" style={{ flex: 1, color: colors.primary }}>
        {title}
      </AppText>
    </Pressable>
  );
}

function FoodColumns({
  name,
  food,
  grams,
  muted = false,
  note,
  onGrams,
}: {
  name: string;
  food: FoodPer100g;
  grams: number;
  muted?: boolean;
  note?: string;
  /** In a row that ticks: tapping the grams changes them (1.8.1; before, only holding the row down). */
  onGrams?: () => void;
}) {
  const amount = (
    <AppText variant="secondary" tabular numberOfLines={1} style={[styles.grams, onGrams && styles.gramsLink]}>
      {formatNumber(grams)}
      {NBSP}g
    </AppText>
  );
  return (
    <>
      <View style={{ flex: 1 }}>
        <AppText variant="bodySm" numberOfLines={2} style={muted && { color: colors.muted }}>
          {name}
        </AppText>
        {note ? (
          <AppText variant="caption" numberOfLines={1}>
            {note}
          </AppText>
        ) : null}
      </View>
      {onGrams ? (
        <Pressable
          onPress={() => {
            Haptics.selectionAsync();
            onGrams();
          }}
          hitSlop={{ top: 12, bottom: 12, left: 8, right: 4 }}
          accessibilityRole="button"
          accessibilityLabel={`Cambiar la cantidad de hoy: ${formatNumber(grams)} gramos`}>
          {amount}
        </Pressable>
      ) : (
        amount
      )}
      <Value value={formatNumber(macrosFor(food, grams).kcal, 0)} unit="kcal" size="control" align="right" style={styles.kcal} />
    </>
  );
}

/** The circle of Hoy: filled once done. */
function Tick({ done }: { done: boolean }) {
  return <Icon name={done ? 'check-circle' : 'circle-outline'} size={22} color={done ? colors.primary : colors.muted} />;
}

/**
 * The label of a meal in today's list: its circle, in line with those of its foods, ticks the whole
 * meal (or unticks it, once all of it is eaten). Without foods of the plan (only something eaten off
 * it, 1.5.4) there is nothing to tick: it only says it is done.
 */
export function MealTickHeader({ label, kcal, done, onToggle }: { label: string; kcal: number; done: boolean; onToggle?: () => void }) {
  return (
    <Pressable
      onPress={
        onToggle
          ? () => {
              Haptics.selectionAsync();
              onToggle();
            }
          : undefined
      }
      disabled={!onToggle}
      hitSlop={{ top: 12, bottom: 4 }}
      accessibilityRole={onToggle ? 'checkbox' : undefined}
      accessibilityState={onToggle ? { checked: done } : undefined}
      accessibilityLabel={onToggle ? `${label}, todo` : label}
      style={styles.mealHead}>
      <Tick done={done} />
      <View style={{ flex: 1 }}>
        <SectionLabel flush right={`${formatNumber(kcal, 0)}${NBSP}kcal`}>
          {label}
        </SectionLabel>
      </View>
    </Pressable>
  );
}

/** Grams of a food with what they come to; `note` says where they count (the plan, or only today). */
export function GramsEditor({
  item,
  note,
  saveLabel = 'Guardar',
  onSave,
}: {
  item: FoodPer100g & { grams: number };
  note?: string;
  /** When saving does something else too («Guardar y marcar como comido»). */
  saveLabel?: string;
  onSave: (grams: number) => void;
}) {
  const [grams, setGrams] = useState(item.grams);
  const m = macrosFor(item, grams);
  const g = (value: number) => `${formatNumber(value, 1)}${NBSP}g`;
  return (
    <>
      <NumberRow label="Gramos" value={grams} onChange={setGrams} step={10} min={0} max={5000} format={(v) => `${formatNumber(v)}${NBSP}g`} />
      <AppText variant="caption" tabular>
        {formatNumber(m.kcal, 0)}
        {NBSP}kcal · Proteína {g(m.protein)} · Grasa {g(m.fat)} · Hidratos {g(m.carbs)}
      </AppText>
      {note ? <AppText variant="caption">{note}</AppText> : null}
      <Button size="lg" title={saveLabel} disabled={grams <= 0} onPress={() => onSave(grams)} />
    </>
  );
}

/** The weekdays whose plan is replaced by the one being copied; `from` (a weekday) is not offered. */
export function CopyDays({ from, onCopy }: { from: IsoWeekday | null; onCopy: (to: IsoWeekday[]) => void }) {
  const [to, setTo] = useState<IsoWeekday[]>([]);
  return (
    <>
      <DayPicker value={to} onChange={setTo} hide={from === null ? [] : [from]} />
      <AppText variant="caption">El plan de los días que elijas se sustituye por este.</AppText>
      <Button size="lg" title="Copiar" disabled={to.length === 0} onPress={() => onCopy(to)} />
    </>
  );
}

const styles = StyleSheet.create({
  gridRow: { flexDirection: 'row', alignItems: 'stretch' },
  gridDivider: { width: StyleSheet.hairlineWidth, backgroundColor: colors.border },
  cell: { flex: 1, minHeight: 72, gap: 2, paddingVertical: spacing.md, paddingHorizontal: spacing.lg, justifyContent: 'center' },
  targetLine: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  meter: { marginTop: spacing.xs },
  foodRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 48,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  // The measures of a ListRow, which cannot say it is a checkbox (as the routines of a day in Cardio).
  shoppingRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg, minHeight: 56, paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
  shoppingCheck: { width: 40, alignItems: 'center' },
  // With the gap of the row, the name starts 12 dp after the circle.
  tick: { marginRight: spacing.xs },
  grams: { minWidth: 64, textAlign: 'right' },
  gramsLink: { textDecorationLine: 'underline' },
  kcal: { minWidth: 72 },
  // The circle sits over those of the foods (the list has the same padding); the kcal, where a label's go.
  mealHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingLeft: spacing.lg, paddingRight: spacing.xs, minHeight: 24 },
});
