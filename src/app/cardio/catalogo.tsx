import { router, Stack, useLocalSearchParams, type Href } from 'expo-router';
import { useState } from 'react';
import { Keyboard, StyleSheet, View } from 'react-native';
import { showActions, showSnackbar } from '@/components/Dialog';
import { SearchField } from '@/components/SearchField';
import { Sheet } from '@/components/Sheet';
import {
  AppText,
  Button,
  Chip,
  EmptyState,
  HeaderButton,
  ListGroup,
  ListRow,
  Loading,
  NumberRow,
  RowIcon,
  Screen,
  cardioIcon,
  useBusy,
} from '@/components/ui';
import { addCardio, hiddenCardioPresets, listCardio, setCardioPresetHidden } from '@/db/repositories/cardio';
import {
  activityOfPreset,
  formatDoneMinutes,
  presetFields,
  presetTrackingLabel,
  searchCardioCatalog,
  type CardioPreset,
} from '@/domain/cardioCatalog';
import { ISO_WEEKDAYS, NO_DAY_PARAM, WEEKDAY_NAMES } from '@/domain/schedule';
import { useDb, useLoader } from '@/hooks/data';
import { emitDataChanged, queueWrite, reschedule, useOnDataChanged } from '@/hooks/editing';
import { doCardioInToday } from '@/hooks/todayCardio';
import { spacing } from '@/theme';

/**
 * Cardio catalog (1.8.0, PLAN.md §6.8): the usual activities, to add one to a day (`dia` = ISO
 * weekday, or `sin` for one of no day) as «Añadir ejercicio» does with the exercises. Tapping one
 * adds it with its way of recording and opens its editor, to give it a target or change its plan;
 * «+» (or a search that finds nothing) opens the empty form for one of the user's own.
 *
 * With `hoy`, it comes from «Hacer otro cardio»: tapping one does it now, as the activity «sin día»
 * of that name (added if the user has none). A long press archives one the user never does; with
 * `archivadas`, the archived ones, which a tap brings back.
 */
export default function CardioCatalogScreen() {
  const { dia, hoy, archivadas } = useLocalSearchParams<{ dia?: string; hoy?: string; archivadas?: string }>();
  const forToday = hoy === '1';
  const archivedOnly = archivadas === '1';
  // As the activity form: null is «sin día», and without `dia` it goes to Monday.
  const weekday = forToday || dia === NO_DAY_PARAM ? null : (ISO_WEEKDAYS.find((d) => String(d) === dia) ?? 1);
  const db = useDb();
  const [query, setQuery] = useState('');
  // «Ya lo he hecho» (1.8.1): the activity to tick in Hoy, and how long it was (0: not said).
  const [done, setDone] = useState<CardioPreset | null>(null);
  const [minutes, setMinutes] = useState(0);
  const [, run] = useBusy();
  const { data, reload } = useLoader(async (db) => ({ hidden: await hiddenCardioPresets(db) }));
  // «Deshacer» may come when the screen on view is the other list (the catalog, or its archived ones).
  useOnDataChanged(reload);

  const title = archivedOnly ? 'Actividades archivadas' : forToday ? 'Hacer otro cardio' : 'Añadir actividad';
  if (!data) {
    return (
      <>
        <Stack.Screen options={{ title }} />
        <Loading />
      </>
    );
  }

  // The form replaces this screen: after «Añadir», back is the week (or Hoy), not the catalog.
  // From «Hacer otro cardio», the form does the new one in Hoy once added (`hoy`).
  const create = (name?: string) =>
    router.replace(
      `/cardio/actividad/nueva?dia=${weekday ?? NO_DAY_PARAM}${forToday ? '&hoy=1' : ''}${name ? `&nombre=${encodeURIComponent(name)}` : ''}` as Href,
    );

  /** In Hoy: the activity «sin día» of that name (added if there is none) is started, or ticked with `already`. */
  const doToday = (preset: CardioPreset, already: { value: string | null } | null) =>
    run(async () => {
      const mine = activityOfPreset(preset, await listCardio(db));
      const id = mine?.id ?? (await queueWrite(() => addCardio(db, null, presetFields(preset))));
      if (!mine) reschedule(db);
      doCardioInToday(id, already);
      router.back();
    });

  const askDone = (preset: CardioPreset) => {
    setMinutes(0);
    setDone(preset);
  };

  const pick = (preset: CardioPreset) =>
    run(async () => {
      if (forToday) {
        // One that is only ticked has nothing to start. The others ask (1.8.1): tapping «Correr» to
        // note a run already done started the GPS.
        if (preset.tracking === 'check') askDone(preset);
        else {
          showActions([
            { text: 'Empezar ahora', icon: 'play', onPress: doToday(preset, null) },
            { text: 'Ya lo he hecho', icon: 'check', onPress: () => askDone(preset) },
          ]);
        }
        return;
      }
      const id = await queueWrite(() => addCardio(db, weekday, presetFields(preset)));
      reschedule(db);
      // Said here (1.8.2): its form opened as «Editar actividad» with «Guardar» off, and nobody knew
      // whether it had been added.
      showSnackbar(`«${preset.name}», ${weekday === null ? 'añadida sin día' : `añadida al ${WEEKDAY_NAMES[weekday].toLowerCase()}`}`);
      router.replace(`/cardio/actividad/${id}?recien=1` as Href);
    });

  // Undone from the Snackbar, so it needs no confirmation (D29).
  const setHidden = (preset: CardioPreset, hidden: boolean) =>
    run(async () => {
      await queueWrite(() => setCardioPresetHidden(db, preset.name, hidden));
      reload();
      // With the keyboard up (after a search), the Snackbar and its «Deshacer» were under it (1.8.1).
      Keyboard.dismiss();
      showSnackbar(hidden ? `«${preset.name}» archivada.` : `«${preset.name}» vuelve al catálogo.`, {
        label: 'Deshacer',
        onPress: async () => {
          await queueWrite(() => setCardioPresetHidden(db, preset.name, !hidden));
          emitDataChanged();
        },
      });
    });

  const wanted = query.trim();
  const visible = searchCardioCatalog(query, data.hidden, archivedOnly);
  // Looked for and archived: it says so and brings it back, instead of offering to create another.
  const archivedFound = !archivedOnly && wanted && visible.length === 0 ? searchCardioCatalog(query, data.hidden, true) : [];

  const search = archivedOnly && data.hidden.length === 0 ? null : <SearchField value={query} onChangeText={setQuery} placeholder="Buscar actividad" />;

  return (
    <Screen top={search} scrollKey={query}>
      <Stack.Screen
        options={{
          title,
          headerRight: archivedOnly ? undefined : () => <HeaderButton icon="plus" label="Actividad propia" onPress={() => create()} />,
        }}
      />
      {/* Above the list (1.8.2): under its 39 rows nobody saw it. */}
      {!archivedOnly && visible.length > 0 ? (
        <AppText variant="caption" style={styles.hint}>
          Mantén pulsada una actividad que no hagas para archivarla.
        </AppText>
      ) : null}
      {visible.length === 0 ? (
        archivedOnly ? (
          <EmptyState icon={wanted ? 'magnify' : 'archive-outline'} title={wanted ? 'Ninguna actividad coincide' : 'No hay actividades archivadas'} />
        ) : archivedFound.length > 0 ? (
          <>
            <AppText variant="secondary">{archivedFound.length === 1 ? 'Está archivada:' : 'Están archivadas:'}</AppText>
            <ListGroup inset={72}>
              {archivedFound.map((preset) => (
                <ListRow
                  key={preset.name}
                  left={<RowIcon name={cardioIcon(preset.name, preset.tracking)} />}
                  title={preset.name}
                  subtitle={presetTrackingLabel(preset)}
                  chevron={false}
                  right="Recuperar"
                  onPress={setHidden(preset, false)}
                />
              ))}
            </ListGroup>
          </>
        ) : (
          <EmptyState
            icon="magnify"
            title="Ninguna actividad coincide"
            action={
              wanted ? (
                <View style={styles.emptyAction}>
                  <Button kind="secondary" icon="plus" title={`Crear «${wanted}»`} onPress={() => create(wanted)} />
                </View>
              ) : undefined
            }
          />
        )
      ) : (
        <>
          <ListGroup inset={72}>
            {visible.map((preset) => (
              <ListRow
                key={preset.name}
                left={<RowIcon name={cardioIcon(preset.name, preset.tracking)} />}
                title={preset.name}
                subtitle={presetTrackingLabel(preset)}
                chevron={false}
                right={archivedOnly ? 'Recuperar' : undefined}
                onPress={archivedOnly ? setHidden(preset, false) : pick(preset)}
                onLongPress={archivedOnly ? undefined : setHidden(preset, true)}
              />
            ))}
          </ListGroup>
        </>
      )}
      <Sheet visible={done !== null} title={done?.name ?? ''} onClose={() => setDone(null)}>
        {/* The usual ones at a tap (1.8.2): an hour and a half was eighteen taps of «+», and nobody found that the figure can be typed. */}
        <View style={styles.quick}>
          {DONE_MINUTES.map((m) => (
            <Chip key={m} label={formatDoneMinutes(m)} selected={minutes === m} onPress={() => setMinutes(m)} />
          ))}
        </View>
        <NumberRow
          label="Duración"
          value={minutes}
          onChange={setMinutes}
          step={5}
          min={0}
          max={600}
          format={(m) => (m > 0 ? formatDoneMinutes(m) : 'Sin apuntar')}
        />
        <AppText variant="caption">Queda hecha hoy, sin grabarla. La duración es opcional: toca la cifra para escribir los minutos.</AppText>
        <Button
          size="lg"
          icon="check"
          title="Apuntar como hecha"
          onPress={() => {
            const preset = done;
            setDone(null);
            if (preset) doToday(preset, { value: minutes > 0 ? formatDoneMinutes(minutes) : null })();
          }}
        />
      </Sheet>

      {/* Archived: out of the catalog; from here they come back, as the exercises do. */}
      {!archivedOnly && !wanted && data.hidden.length > 0 ? (
        <ListGroup>
          <ListRow
            left={<RowIcon name="archive-outline" />}
            title="Actividades archivadas"
            right={String(data.hidden.length)}
            onPress={() => router.push('/cardio/catalogo?archivadas=1' as Href)}
          />
        </ListGroup>
      ) : null}
    </Screen>
  );
}

/** The durations offered at a tap in «Ya lo he hecho». */
const DONE_MINUTES = [30, 60, 90];

const styles = StyleSheet.create({
  quick: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  emptyAction: { alignSelf: 'stretch', marginTop: spacing.sm },
  hint: { paddingHorizontal: spacing.lg },
});
