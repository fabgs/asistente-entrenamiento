import * as Haptics from 'expo-haptics';
import { router, Stack, useLocalSearchParams, type Href } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { showSnackbar } from '@/components/Dialog';
import { SearchField } from '@/components/SearchField';
import { AppText, Button, EmptyState, HeaderButton, ListGroup, ListRow, Loading, RowIcon, Screen, cardioIcon, useBusy } from '@/components/ui';
import { addCardio, hiddenCardioPresets, listCardio, setCardioPresetHidden } from '@/db/repositories/cardio';
import { activityOfPreset, presetFields, presetTrackingLabel, searchCardioCatalog, type CardioPreset } from '@/domain/cardioCatalog';
import { ISO_WEEKDAYS, NO_DAY_PARAM } from '@/domain/schedule';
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
  const create = (name?: string) =>
    router.replace(`/cardio/actividad/nueva?dia=${weekday ?? NO_DAY_PARAM}${name ? `&nombre=${encodeURIComponent(name)}` : ''}` as Href);

  const pick = (preset: CardioPreset) =>
    run(async () => {
      if (forToday) {
        const mine = activityOfPreset(preset, await listCardio(db));
        const id = mine?.id ?? (await queueWrite(() => addCardio(db, null, presetFields(preset))));
        if (!mine) reschedule(db);
        doCardioInToday(id);
        router.back();
        return;
      }
      const id = await queueWrite(() => addCardio(db, weekday, presetFields(preset)));
      reschedule(db);
      router.replace(`/cardio/actividad/${id}` as Href);
    });

  // Undone from the Snackbar, so it needs no confirmation (D29).
  const setHidden = (preset: CardioPreset, hidden: boolean) =>
    run(async () => {
      await queueWrite(() => setCardioPresetHidden(db, preset.name, hidden));
      reload();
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

  return (
    <Screen>
      <Stack.Screen
        options={{
          title,
          headerRight: archivedOnly ? undefined : () => <HeaderButton icon="plus" label="Actividad propia" onPress={() => create()} />,
        }}
      />
      {archivedOnly && data.hidden.length === 0 ? null : (
        <SearchField value={query} onChangeText={setQuery} placeholder="Buscar actividad" />
      )}
      {visible.length === 0 ? (
        archivedOnly ? (
          <EmptyState icon={wanted ? 'magnify' : 'archive-outline'} title={wanted ? 'Ninguna actividad coincide' : 'No hay actividades archivadas'} />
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
                onLongPress={
                  archivedOnly
                    ? undefined
                    : () => {
                        Haptics.selectionAsync();
                        setHidden(preset, true)();
                      }
                }
              />
            ))}
          </ListGroup>
          {archivedOnly ? null : (
            <AppText variant="caption" style={styles.hint}>
              Mantén pulsada una actividad que no hagas para archivarla.
            </AppText>
          )}
        </>
      )}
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

const styles = StyleSheet.create({
  emptyAction: { alignSelf: 'stretch', marginTop: spacing.sm },
  hint: { paddingHorizontal: spacing.lg },
});
