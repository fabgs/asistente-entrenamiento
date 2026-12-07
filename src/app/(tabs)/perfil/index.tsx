import { router, useNavigation } from 'expo-router';
import { useLayoutEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { pickDate } from '@/components/datePick';
import { showDialog, showPrompt, showSnackbar } from '@/components/Dialog';
import { LineChart } from '@/components/LineChart';
import { MuscleWeekSection } from '@/components/MuscleWeek';
import { WeightSheet } from '@/components/WeightSheet';
import {
  AppText,
  Button,
  Card,
  TabHeaderButton,
  ListGroup,
  ListRow,
  Loading,
  NumberRow,
  RowIcon,
  Screen,
  Section,
  Segmented,
  Value,
} from '@/components/ui';
import { loadMuscleWeek, type MuscleWeekData } from '@/db/repositories/muscles';
import { workoutCounts } from '@/db/repositories/records';
import {
  deleteWeight,
  getProfile,
  getSettings,
  listWeights,
  logWeight,
  nutritionTargetsOf,
  updateProfile,
  updateSettings,
  type MuscleMapMode,
  type Profile,
  type WeightEntry,
} from '@/db/repositories/settings';
import { formatWeightDelta, goalLabel, missingForTargets } from '@/domain/bodyProfile';
import { formatDateWithYear, formatNumber, formatShortDate, maskTypedDate, NBSP, parseTypedDate, typedDateOf } from '@/domain/format';
import { countOf } from '@/domain/progress';
import { ageOn, type Sex } from '@/domain/nutrition';
import { localDateString, parseLocalDate, pickerStartDate } from '@/domain/schedule';
import { useDb, useLoader } from '@/hooks/data';
import { colors, spacing } from '@/theme';

/** The rest are in their own screen (`pesos.tsx`), which loads them as it scrolls. */
const RECENT_WEIGHTS = 3;
const FIRST_WEIGHT_KG = 70;
const FIRST_HEIGHT_CM = 170;
const HEIGHT_CM = { min: 100, max: 230 };

/**
 * Your body (PLAN.md §4): the muscles of the week, the weight and the data the targets come from.
 * The targets themselves, with the goal and the activity, are in `objetivos.tsx`.
 */
export default function ProfileScreen() {
  const navigation = useNavigation();
  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () => <TabHeaderButton icon="cog-outline" label="Ajustes" onPress={() => router.push('/ajustes')} />,
    });
  }, [navigation]);

  const { data, reload } = useLoader(async (db) => {
    const today = localDateString(new Date());
    return {
      today,
      profile: await getProfile(db),
      weights: await listWeights(db),
      muscles: await loadMuscleWeek(db, today),
      mapMode: (await getSettings(db)).muscleMapMode,
      counts: await workoutCounts(db),
    };
  });

  if (!data) return <Loading />;
  // Remounts when the profile changed elsewhere (a restored copy, the targets screen), not on every edit made here.
  return (
    <ProfileBody
      key={JSON.stringify(data.profile)}
      initial={data.profile}
      weights={data.weights}
      muscles={data.muscles}
      mapMode={data.mapMode}
      counts={data.counts}
      today={data.today}
      onWeightsChanged={reload}
    />
  );
}

function ProfileBody({
  initial,
  weights,
  muscles,
  mapMode,
  counts,
  today,
  onWeightsChanged,
}: {
  initial: Profile;
  /** Newest first. */
  weights: WeightEntry[];
  muscles: MuscleWeekData;
  mapMode: MuscleMapMode;
  counts: { workouts: number; sets: number };
  today: string;
  onWeightsChanged: () => Promise<void>;
}) {
  const db = useDb();
  const [profile, setProfile] = useState(initial);
  const [sheet, setSheet] = useState<{ entry: WeightEntry | null } | null>(null);
  const [mode, setMode] = useState(mapMode);
  const changeMode = (next: MuscleMapMode) => {
    setMode(next);
    void updateSettings(db, { muscleMapMode: next });
  };
  const weight = weights[0]?.weightKg ?? null;
  const targets = nutritionTargetsOf(profile, weight, today);
  const missing = missingForTargets({ ...profile, weightKg: weight });

  // The moment the profile is complete, what it was for (1.8.1): the figure appeared in a row
  // further down and nobody knew that was the answer.
  const targetLine = (kcal: number) => `Tu objetivo: ${formatNumber(kcal, 0)}${NBSP}kcal al día`;
  const seeTargets = { label: 'Ver', onPress: () => router.push('/objetivos') };

  /** `base`: the profile it is added to, when several are saved in a row («Completa tu perfil»). */
  const save = (patch: Partial<Profile>, base: Profile = profile) => {
    setProfile((p) => ({ ...p, ...patch }));
    void updateProfile(db, patch);
    const now = nutritionTargetsOf({ ...base, ...patch }, weight, today);
    if (!nutritionTargetsOf(base, weight, today) && now) showSnackbar(targetLine(now.targetKcal), seeTargets);
  };

  /**
   * «Completa tu perfil» (1.8.2): what is missing, asked one thing after another, ending in the
   * weight sheet, whose saving says the calories. Until then the card was a text that did nothing
   * and each datum had to be found further down. Cancelling any step leaves what was already saved.
   */
  const complete = async () => {
    let next = profile;
    const first = !next.birthDate || next.heightCm === null;
    if (!next.birthDate) {
      const birthDate = await askBirthDate(null, today);
      if (!birthDate) return;
      save({ birthDate }, next);
      next = { ...next, birthDate };
    }
    if (next.heightCm === null) {
      const heightCm = await askHeight();
      if (heightCm === null) return;
      save({ heightCm }, next);
      next = { ...next, heightCm };
    }
    if (first) {
      const sex = await askSex();
      if (!sex) return;
      if (sex !== next.sex) save({ sex }, next);
    }
    if (weight === null) setSheet({ entry: null });
  };

  const saveWeight = async (date: string, kg: number) => {
    setSheet(null);
    await logWeight(db, date, kg);
    await onWeightsChanged();
    const now = date === today || weight === null ? nutritionTargetsOf(profile, kg, today) : null;
    if (!targets && now) showSnackbar(`Peso guardado. ${targetLine(now.targetKcal)}`, seeTargets);
    else showSnackbar(`Peso guardado: ${formatNumber(kg, 1)}${NBSP}kg`);
  };

  const removeWeight = async (entry: WeightEntry) => {
    setSheet(null);
    if (!(await deleteWeight(db, entry.date))) return;
    await onWeightsChanged();
    showSnackbar('Pesaje borrado', {
      label: 'Deshacer',
      onPress: async () => {
        await logWeight(db, entry.date, entry.weightKg);
        await onWeightsChanged();
      },
    });
  };

  return (
    <Screen>
      {missing ? (
        <ListGroup>
          <ListRow
            left={<RowIcon name="account-alert-outline" color={colors.warning} />}
            title="Completa tu perfil"
            subtitle={<AppText variant="secondary">{missing}. Toca y te lo pregunto para calcular tus calorías.</AppText>}
            onPress={complete}
          />
        </ListGroup>
      ) : null}

      <MuscleWeekSection week={muscles} sex={profile.sex} today={today} mode={mode} onModeChange={changeMode} />

      {/* Of all time, apart from the week above. */}
      <ListGroup>
        <ListRow
          title="Récords"
          subtitle={
            counts.workouts > 0
              ? `${countOf(counts.workouts, 'entreno', 'entrenos')} · ${countOf(counts.sets, 'serie', 'series')}`
              : 'Sin entrenos todavía'
          }
          onPress={() => router.push('/records')}
        />
      </ListGroup>

      <Section label="Peso corporal">
        <Button kind="secondary" icon="plus" title="Registrar peso" onPress={() => setSheet({ entry: null })} />
        <WeightHistory weights={weights} onOpen={(entry) => setSheet({ entry })} />
      </Section>

      <ListGroup>
        <ListRow
          title="Objetivos del día"
          subtitle={goalLabel(profile.deficitKcal)}
          right={targets ? <Value value={formatNumber(targets.targetKcal, 0)} unit="kcal" size="rowValue" /> : undefined}
          onPress={() => router.push('/objetivos')}
        />
      </ListGroup>

      <Section label="Mis datos">
        <ListGroup>
          <ListRow
            title="Fecha de nacimiento"
            subtitle={profile.birthDate ? `${ageOn(profile.birthDate, today)} años` : undefined}
            right={<RowValue text={profile.birthDate ? shortDateWithYear(profile.birthDate) : null} />}
            onPress={async () => {
              const birthDate = await askBirthDate(profile.birthDate, today);
              if (birthDate && birthDate !== profile.birthDate) save({ birthDate });
            }}
          />
          <View style={styles.inlineRow}>
            <NumberRow
              label="Altura"
              value={profile.heightCm ?? FIRST_HEIGHT_CM}
              onChange={(cm) => save({ heightCm: profile.heightCm === null ? FIRST_HEIGHT_CM : cm })}
              min={HEIGHT_CM.min}
              max={HEIGHT_CM.max}
              format={(cm) => (profile.heightCm === null ? '–' : `${formatNumber(cm)}${NBSP}cm`)}
            />
          </View>
          <View style={[styles.inlineRow, styles.segmentRow]}>
            <AppText variant="rowTitle" style={{ flex: 1 }}>
              Sexo
            </AppText>
            <Segmented<Sex>
              style={styles.sex}
              options={[
                { value: 'male', label: 'Hombre' },
                { value: 'female', label: 'Mujer' },
              ]}
              value={profile.sex}
              onChange={(sex) => save({ sex })}
            />
          </View>
        </ListGroup>
      </Section>

      <WeightSheet
        open={sheet !== null}
        entry={sheet?.entry ?? null}
        start={sheet?.entry?.weightKg ?? weight ?? FIRST_WEIGHT_KG}
        canDelete={weights.length > 1}
        onClose={() => setSheet(null)}
        onSave={(kg) => saveWeight(sheet?.entry ? sheet.entry.date : today, kg)}
        onDelete={removeWeight}
      />
    </Screen>
  );
}

/** Value of a row, or «Elegir» while it is missing. */
function RowValue({ text }: { text: string | null }) {
  return text ? (
    <AppText variant="rowValue" tabular>
      {text}
    </AppText>
  ) : (
    <AppText variant="secondary">Elegir</AppText>
  );
}

/** "25 jun 1995" */
const shortDateWithYear = (iso: string) => `${formatShortDate(iso)} ${iso.slice(0, 4)}`;

/**
 * The birth date, typed (1.8.2): day, month and year on the number pad, the bars put in as they come.
 * The wheels of the system (1.8.1) took the testers 10 to 25 moves and made one give up; the
 * calendar before them started in 2001 and went month by month. Since 1.8.6 the wheels are back as
 * the other way, «Elegir con la rueda» under the field: the user found the iPhone's wheel easy and
 * asked for both. It opens on what was typed, if it is a date. Null if cancelled.
 */
function askBirthDate(value: string | null, today: string): Promise<string | null> {
  return new Promise((resolve) => {
    let wheel = false;
    void showPrompt('Fecha de nacimiento', {
      value: value ? typedDateOf(value) : '',
      message: 'Escribe el día, el mes y el año.',
      placeholder: 'DD/MM/AAAA',
      keyboard: 'number',
      format: maskTypedDate,
      validate: (typed) => {
        const parsed = parseTypedDate(typed, today);
        return 'error' in parsed ? parsed.error : null;
      },
      other: {
        text: 'Elegir con la rueda',
        icon: 'gesture-swipe-vertical',
        onPress: (typed) => {
          wheel = true;
          const parsed = parseTypedDate(typed, today);
          pickDate({
            value: pickerStartDate('iso' in parsed ? parsed.iso : value, WHEEL_STARTS_YEARS_AGO),
            mode: 'date',
            title: 'Fecha de nacimiento',
            maximumDate: parseLocalDate(today),
            wheels: true,
            onPick: (date) => resolve(localDateString(date)),
            onCancel: () => resolve(null),
          });
        },
      },
    }).then((text) => {
      if (wheel) return;
      const parsed = text === null ? null : parseTypedDate(text, today);
      resolve(parsed && 'iso' in parsed ? parsed.iso : null);
    });
  });
}

/** With no date yet, the wheel opens this many years back, not on today. */
const WHEEL_STARTS_YEARS_AGO = 25;

async function askHeight(): Promise<number | null> {
  const read = (typed: string) => {
    const cm = Number(typed.trim());
    return /^\d+$/.test(typed.trim()) && cm >= HEIGHT_CM.min && cm <= HEIGHT_CM.max ? cm : null;
  };
  const text = await showPrompt('Altura', {
    value: '',
    placeholder: String(FIRST_HEIGHT_CM),
    keyboard: 'number',
    suffix: 'cm',
    validate: (typed) => (read(typed) === null ? `En centímetros, entre ${HEIGHT_CM.min} y ${HEIGHT_CM.max}` : null),
  });
  return text === null ? null : read(text);
}

/** Asked, not left at the «Hombre» a new profile comes with: it changes the calories. */
function askSex(): Promise<Sex | null> {
  return new Promise((resolve) =>
    showDialog('Sexo', 'Cambia el cálculo de tus calorías.', [
      { text: 'Hombre', onPress: () => resolve('male') },
      { text: 'Mujer', onPress: () => resolve('female') },
      { text: 'Cancelar', style: 'cancel', onPress: () => resolve(null) },
    ]),
  );
}

function WeightHistory({ weights, onOpen }: { weights: WeightEntry[]; onOpen: (entry: WeightEntry) => void }) {
  if (weights.length === 0) return null;
  const oldest = weights[weights.length - 1];

  return (
    <>
      {weights.length > 1 ? (
        <Card>
          <LineChart
            title="Evolución"
            points={[...weights].reverse().map((w) => ({ label: formatShortDate(w.date), value: w.weightKg }))}
            format={(v) => `${formatNumber(v)} kg`}
            tickFormat={(v) => formatNumber(v, 1)}
          />
          <AppText variant="caption">
            {formatWeightDelta(weights[0].weightKg - oldest.weightKg)} desde el {formatDateWithYear(oldest.date)}
          </AppText>
        </Card>
      ) : null}
      <ListGroup>
        {weights.slice(0, RECENT_WEIGHTS).map((w) => (
          <ListRow
            key={w.date}
            title={formatDateWithYear(w.date)}
            right={<Value value={formatNumber(w.weightKg)} unit="kg" size="rowValue" />}
            onPress={() => onOpen(w)}
          />
        ))}
        {weights.length > RECENT_WEIGHTS ? (
          <ListRow title="Todos los pesajes" right={String(weights.length)} onPress={() => router.push('/pesos')} />
        ) : null}
      </ListGroup>
    </>
  );
}

const styles = StyleSheet.create({
  inlineRow: { paddingHorizontal: spacing.lg },
  segmentRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 56 },
  sex: { width: 200 },
});
