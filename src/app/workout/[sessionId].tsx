import * as Haptics from 'expo-haptics';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { Redirect, router, Stack, useLocalSearchParams, usePreventRemove } from 'expo-router';
import { Fragment, useEffect, useRef, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { showActions, showDialog, showSnackbar } from '@/components/Dialog';
import { SuggestionAction, SuggestionLine } from '@/components/Recommendation';
import { Ring } from '@/components/Ring';
import { Sheet } from '@/components/Sheet';
import {
  AddRow,
  AppText,
  BottomBar,
  Button,
  Card,
  EmptyState,
  ExerciseIcon,
  HeaderActions,
  HeaderTextButton,
  Icon,
  IconButton,
  ListGroup,
  ListRow,
  Loading,
  ProgressBar,
  ROW_ICON_INSET,
  Row,
  RowIcon,
  Screen,
  Segmented,
  Stepper,
  Tag,
  Value,
  ActionHint,
} from '@/components/ui';
import { allExerciseMuscles } from '@/db/repositories/muscles';
import { getRoutine, isBodyweight, type Slot } from '@/db/repositories/routines';
import {
  deleteSet,
  discardSession,
  endRest as leaveRest,
  endWarmup,
  finishSession,
  getSession,
  isWarmingUp,
  lastReps,
  lastWarmupOf,
  lastWarmups,
  listSets,
  logSet,
  logWarmupSet,
  openSlot,
  restoreSet,
  sessionSlots,
  setWeightToday,
  updateSessionState,
  updateSetReps,
  updateSetWeight,
  type Session,
  type SetLog,
} from '@/db/repositories/sessions';
import { recordSetsOf } from '@/db/repositories/records';
import { recordOf, recordText } from '@/domain/records';
import { getSettings, toProgressionSettings, updateSettings } from '@/db/repositories/settings';
import {
  applyChange,
  listOpenChanges,
  setSlotWeightManually,
  undoChange,
  type WeightChange,
} from '@/db/repositories/weightChanges';
import {
  capitalizeFirst,
  formatClock,
  formatCountdown,
  formatKg,
  formatLoad,
  formatMinutes,
  formatNumber,
  formatTarget,
  spokenTarget,
} from '@/domain/format';
import type { ExerciseMuscles } from '@/domain/muscles';
import type { RepTarget } from '@/domain/types';
import { warmupProposal, type WarmupSet } from '@/domain/warmup';
import { nextPendingSlot, nextStep, setsDone, unfinishedText, type NextStep } from '@/domain/workoutMachine';
import { useDb, useLoader, useNow } from '@/hooks/data';
import { reschedule } from '@/hooks/editing';
import { maybeAutoBackup } from '@/services/backup';
import { ANDROID_ALARM_SETTINGS, openOverlaySettings } from '@/services/notifications';
import {
  canDrawOverlays,
  cancelRestEnd,
  restDeadline,
  restIsOver,
  scheduleRestEnd,
  shiftDeadline,
} from '@/services/restTimer';
import { clearWorkoutInProgress, completedLabel, describeNext, showWorkoutInProgress } from '@/services/workoutInProgress';
import { colors, maxFontScale, radius, spacing, type } from '@/theme';

const KEEP_AWAKE_TAG = 'workout';
/** The set cells are 48 dp high: their texts grow less with the system font. */
const CELL_MAX_SCALE = 1.15;

const setsLabel = (n: number) => (n === 1 ? '1 serie' : `${n} series`);

function defaultReps(target: RepTarget): number {
  if (target.kind === 'range') return target.min;
  if (target.kind === 'fixed') return target.reps;
  return 10;
}

const restSecondsOf = (slot: Slot | undefined, fallback: number) => slot?.restSeconds ?? fallback;

export default function WorkoutScreen() {
  const { sessionId } = useLocalSearchParams<{ sessionId: string }>();
  const id = Number(sessionId);
  const db = useDb();
  // Looking at the exercise list while the rest keeps counting.
  const [browsing, setBrowsing] = useState(false);
  // The set that was a record when it was done (1.4.10): its row in the rest says so.
  const [recordSetId, setRecordSetId] = useState<number | null>(null);

  const { data, reload } = useLoader(async (db) => {
    const session = await getSession(db, id);
    if (!session) return null;
    const sets = await listSets(db, id);
    const slots = await sessionSlots(db, session, sets);
    // A loose workout, and an exercise added only for today (1.6.0), borrow their exercises from
    // routines: «Cambiar peso» says which one it changes.
    const routineNames = new Map<number, string>();
    for (const routineId of new Set(slots.filter((s) => session.routineId === null || s.extra).map((s) => s.routineId))) {
      const routine = await getRoutine(db, routineId);
      if (routine) routineNames.set(routineId, routine.name);
    }
    const lastBySlot = new Map<number, number[]>();
    const warmupsBySlot = new Map<number, WarmupSet[]>();
    for (const s of slots) {
      lastBySlot.set(s.id, await lastReps(db, s.id));
      warmupsBySlot.set(s.id, await lastWarmups(db, s.id));
    }
    return {
      session,
      slots,
      lastBySlot,
      warmupsBySlot,
      routineNames,
      muscles: await allExerciseMuscles(db),
      sets,
      settings: await getSettings(db),
      overlayAllowed: canDrawOverlays(),
      openChanges: await listOpenChanges(db),
      lastWarmupMs: session.routineId !== null && isWarmingUp(session) ? await lastWarmupOf(db, session.routineId) : null,
    };
  });

  // Back from a set, the rest or the warm-up shows the exercise list instead of leaving the workout.
  const resting = !!data?.session.restEndsAt;
  const warming = data ? isWarmingUp(data.session) : false;
  const inSet = !resting && !warming && data?.session.currentSlotId != null;
  // A loose workout with nothing done yet is dropped on the way out: there is nothing to keep.
  const [leaving, setLeaving] = useState(false);
  const emptyLoose = data?.session.routineId === null && data.sets.length === 0;
  const allowLeaving = usePreventRemove(!leaving && data?.session.status === 'in_progress' && (((resting || warming) && !browsing) || inSet), ({ repeat }) => {
    if (resting || warming) setBrowsing(true);
    else if (emptyLoose) {
      clearWorkoutInProgress();
      // Letting go of the back button and going back in one go: as two renders, the header was
      // updated while its screen was already leaving and react-native-screens crashed (1.5.0).
      discardSession(db, id).then(() => {
        setLeaving(true);
        repeat();
      });
    } else updateSessionState(db, id, { currentSlotId: null }).then(reload);
  });

  const keepAwake = data?.settings.keepAwake ?? false;
  useEffect(() => {
    if (!keepAwake) return;
    activateKeepAwakeAsync(KEEP_AWAKE_TAG);
    return () => {
      deactivateKeepAwake(KEEP_AWAKE_TAG);
    };
  }, [keepAwake]);

  // Every change of the workout updates its notification, which takes the user back here.
  useEffect(() => {
    if (data?.session.status === 'in_progress') showWorkoutInProgress(data.session, data.slots, data.sets);
  }, [data]);

  if (data === undefined) return <Loading />;
  if (data === null) {
    return <EmptyState icon="dumbbell" title="No se encontró este entreno" text="Puede que se descartara." />;
  }

  const { session, slots, sets, settings } = data;
  if (session.status !== 'in_progress') return <Redirect href={`/workout/resumen/${id}`} />;

  const planned = slots.map((s) => ({ slotId: s.id, sets: s.sets }));
  const skipped = session.skippedSlotIds;
  const current = slots.find((s) => s.id === session.currentSlotId) ?? null;
  const loose = session.routineId === null;
  const done = completedLabel(session, slots);

  const update = async (patch: Parameters<typeof updateSessionState>[2]) => {
    await updateSessionState(db, id, patch);
    await reload();
  };

  // Leaving for good (discarded or finished): from the warm-up, the rest or a set, the guard above
  // would take it for a Back and keep the screen, showing the list of a workout that is gone.
  const leave = (go: () => void) => {
    setLeaving(true);
    allowLeaving();
    go();
  };

  const finish = async () => {
    clearWorkoutInProgress();
    await cancelRestEnd(id);
    const result = await finishSession(db, id, toProgressionSettings(settings));
    leave(() => (result === 'discarded' ? router.dismissTo('/') : router.replace(`/workout/resumen/${id}?nuevo=1`)));
    // A routine put off to another day and trained before it is not due that day any more (1.8.10).
    reschedule(db);
    maybeAutoBackup(db, undefined, { force: true });
  };

  const confirmFinish = () => {
    const left = unfinishedText(
      slots.filter((s) => !skipped.includes(s.id)).map((s) => ({ slotId: s.id, sets: s.sets, name: s.exerciseName })),
      sets,
    );
    if (left === null) {
      finish();
      return;
    }
    showDialog(
      '¿Terminar ya?',
      `${left} Las series hechas se guardan igual.`,
      [
        { text: 'Terminar', onPress: finish },
        { text: 'Seguir entrenando', style: 'cancel' },
      ],
    );
  };

  const discard = () =>
    showDialog('¿Descartar el entreno?', 'Se borran todas las series de hoy y no se puede deshacer.', [
      {
        text: 'Descartar',
        style: 'destructive',
        onPress: async () => {
          clearWorkoutInProgress();
          await cancelRestEnd(id);
          await discardSession(db, id);
          leave(() => router.dismissTo('/'));
        },
      },
      { text: 'Cancelar', style: 'cancel' },
    ]);

  const chooseSlot = async (slotId: number) => {
    setBrowsing(false);
    const unskipped = skipped.filter((s) => s !== slotId);
    const slot = slots.find((s) => s.id === slotId)!;
    if (warming) {
      // Choosing one starts it (1.8.2): back in the warm-up with it as «Siguiente», four of five
      // testers did not see why «Empezar» had to be tapped again. The bar of the list goes back to
      // the warm-up without choosing.
      await updateSessionState(db, id, { skippedSlotIds: unskipped });
      await endWarmup(db, id, slotId);
      await reload();
      return;
    }
    if (session.restEndsAt && !restIsOver(session.restEndsAt)) {
      // Still resting: the chosen exercise comes next and the rest keeps counting. One already done
      // comes as one more set (until 1.5.3 it opened that set and the rest was lost).
      const extra = setsDone(slotId, sets) >= slot.sets;
      const next = nextStep(planned, sets, unskipped, slotId, extra);
      await scheduleRestEnd(id, session.restEndsAt, describeNext(next, slots, done), settings.restOverlay).catch(() => null);
      await update({ currentSlotId: slotId, skippedSlotIds: unskipped, nextExtra: extra });
      return;
    }
    if (session.restEndsAt) await cancelRestEnd(id);
    await openSlot(db, id, slotId, unskipped);
    await reload();
  };

  const completeSet = async (slot: Slot, reps: number) => {
    // What there was before this set: beating the best set of the exercise is said, once and quietly.
    const earlier = await recordSetsOf(db, slot.exerciseId, id).catch(() => []);
    const setId = await logSet(db, id, slot, reps);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    const record = recordOf(earlier, { weightKg: slot.weightKg, reps }, slot.unit, id);
    setRecordSetId(record ? setId : null);
    if (record) showSnackbar(recordText(record, slot.unit, { bodyweight: isBodyweight(slot), pair: slot.exercisePair }));
    const next = nextStep(planned, [...sets, { slotId: slot.id }], skipped, slot.id);
    setBrowsing(false);
    if (next.kind === 'finished') {
      // The list then shows the "Rutina completada" card.
      await update({ currentSlotId: null, restEndsAt: null });
      return;
    }
    const endsAt = restDeadline(restSecondsOf(slot, settings.restSecondsDefault));
    let notificationId: string | null = null;
    try {
      notificationId = await scheduleRestEnd(id, endsAt, describeNext(next, slots, done), settings.restOverlay);
    } catch (e) {
      console.warn('Could not schedule rest alarm', e);
    }
    await update({ restEndsAt: endsAt, restNotificationId: notificationId });
  };

  const adjustRest = async (deltaSeconds: number) => {
    if (!session.restEndsAt) return;
    const endsAt = shiftDeadline(session.restEndsAt, deltaSeconds);
    const next = nextStep(planned, sets, skipped, session.currentSlotId ?? -1, session.nextExtra);
    await scheduleRestEnd(id, endsAt, describeNext(next, slots, done), settings.restOverlay).catch(() => null);
    await update({ restEndsAt: endsAt });
  };

  // Leaving the rest starts the next set: its time and the real rest are measured from here.
  const endRest = async (goToSlot: number | null | 'same') => {
    await cancelRestEnd(id);
    await leaveRest(db, id, goToSlot);
    await reload();
  };

  const restNext = nextStep(planned, sets, skipped, session.currentSlotId ?? -1, session.nextExtra);
  const restSlotDone = current !== null && setsDone(current.id, sets) >= current.sets;

  /** «Una serie más» (1.5.4): after the last set of an exercise, one more of it before the next; «Deshacer» puts the next back. */
  const setExtraNext = async (slotId: number, extra: boolean) => {
    // Read again: «Deshacer» may come after ±30 s, after the rest or after choosing another exercise.
    const fresh = await getSession(db, id);
    if (!fresh?.restEndsAt || fresh.currentSlotId !== slotId) return;
    if (!restIsOver(fresh.restEndsAt)) {
      const next = nextStep(planned, sets, skipped, slotId, extra);
      await scheduleRestEnd(id, fresh.restEndsAt, describeNext(next, slots, done), settings.restOverlay).catch(() => null);
    }
    await update({ nextExtra: extra });
  };
  const oneMoreSet = async () => {
    if (!current) return;
    const slotId = current.id;
    Haptics.selectionAsync();
    await setExtraNext(slotId, true);
    showSnackbar('Siguiente: serie extra', { label: 'Deshacer', onPress: () => setExtraNext(slotId, false) });
  };

  const continueAfterRest = () => {
    setBrowsing(false);
    if (restNext.kind === 'next_set') endRest('same');
    else if (restNext.kind === 'next_exercise') endRest(restNext.slotId);
    else endRest(null).then(confirmFinish);
  };

  // Corrections never touch the rest: its countdown and alarm go on.
  const correctSet = async (set: SetLog, reps: number, weightKg?: number | null) => {
    // A correction never announces a record: it only takes the tag away (the summary works it out again).
    setRecordSetId(null);
    await updateSetReps(db, set.id, reps);
    if (weightKg !== undefined) await updateSetWeight(db, set.id, weightKg);
    reload();
  };
  const removeSet = async (set: SetLog) => {
    setRecordSetId(null);
    await deleteSet(db, set.id);
    reload();
    showSnackbar(set.isWarmup ? 'Aproximación borrada' : 'Serie borrada', {
      label: 'Deshacer',
      onPress: async () => {
        await restoreSet(db, set);
        reload();
      },
    });
  };

  const title = session.routineName ?? 'Ejercicio suelto';
  const menuButton = () => (
    <HeaderActions>
      <IconButton
        icon="dots-vertical"
        label="Más acciones"
        onPress={() => showActions([{ text: 'Descartar entreno', icon: 'trash-can-outline', destructive: true, onPress: discard }])}
      />
    </HeaderActions>
  );
  // The first exercise, or the one chosen in the list while warming up.
  const warmupNext = warming ? (current ?? slots.find((s) => s.id === nextPendingSlot(planned, sets, skipped, null)) ?? null) : null;

  if (warming && !browsing) {
    return (
      <>
        <Stack.Screen options={{ title, headerRight: menuButton }} />
        <WarmupView
          startedAt={session.warmupStartedAt ?? session.startedAt}
          lastMs={data.lastWarmupMs}
          nextSlot={warmupNext}
          nextMuscles={warmupNext ? data.muscles.get(warmupNext.exerciseId) : undefined}
          nextSlotDone={warmupNext ? setsDone(warmupNext.id, sets) : 0}
          onBrowse={() => setBrowsing(true)}
          onStart={async () => {
            await endWarmup(db, id, warmupNext?.id ?? null);
            await reload();
          }}
        />
      </>
    );
  }

  if (session.restEndsAt && !browsing) {
    const restSlot = slots.find((s) => s.id === session.currentSlotId);
    const nextSlot = restNext.kind === 'finished' ? null : (slots.find((s) => s.id === restNext.slotId) ?? null);
    const lastSet = sets.filter((s) => !s.isWarmup).reduce<SetLog | null>((a, b) => (a && a.completedAt > b.completedAt ? a : b), null);
    return (
      <>
        {/* A loose exercise (1.8.2) is left from the header: with sets still planned, the five testers
            only found Back. Under the card it fell below the fold. */}
        <Stack.Screen
          options={{
            title,
            headerRight:
              loose && restNext.kind !== 'finished'
                ? () => <HeaderTextButton icon="flag-checkered" title="Terminar" label="Terminar entreno" onPress={confirmFinish} />
                : undefined,
          }}
        />
        <RestView
          endsAt={session.restEndsAt}
          totalSeconds={restSecondsOf(restSlot, settings.restSecondsDefault)}
          next={restNext}
          nextSlot={nextSlot}
          nextMuscles={nextSlot ? data.muscles.get(nextSlot.exerciseId) : undefined}
          nextSlotDone={nextSlot ? setsDone(nextSlot.id, sets) : 0}
          onBrowse={() => setBrowsing(true)}
          lastSet={lastSet}
          lastSlot={lastSet ? slots.find((s) => s.id === lastSet.slotId) : undefined}
          lastIsRecord={lastSet !== null && lastSet.id === recordSetId}
          onCorrect={correctSet}
          onDelete={removeSet}
          onAdjust={adjustRest}
          onContinue={continueAfterRest}
          oneMore={restSlotDone && !session.nextExtra && current ? { name: current.exerciseName, onPress: oneMoreSet } : null}
          askOverlay={ANDROID_ALARM_SETTINGS && settings.restOverlay && !data.overlayAllowed}
          onGrantOverlay={openOverlaySettings}
          onDeclineOverlay={async () => {
            await updateSettings(db, { restOverlay: false });
            reload();
          }}
        />
      </>
    );
  }

  if (current && !session.restEndsAt && !warming) {
    const slotSets = sets.filter((s) => s.slotId === current.id && !s.isWarmup);
    const warmups = sets.filter((s) => s.slotId === current.id && s.isWarmup);
    const skip = async () => {
      await update({ currentSlotId: null, skippedSlotIds: [...skipped, current.id] });
      showSnackbar('Lo dejas para después: sigue en la lista', {
        label: 'Deshacer',
        onPress: () => update({ currentSlotId: current.id, skippedSlotIds: skipped.filter((s) => s !== current.id) }),
      });
    };
    return (
      <SetView
        key={`${current.id}-${slotSets.length}`}
        title={title}
        slot={current}
        onBrowse={loose ? undefined : () => update({ currentSlotId: null })}
        onList={() => update({ currentSlotId: null })}
        onFinish={sets.some((s) => !s.isWarmup) ? confirmFinish : undefined}
        finishInSight={loose}
        slotSets={slotSets}
        warmups={warmups}
        lastWarmups={data.warmupsBySlot.get(current.id) ?? []}
        increment={current.incrementKg ?? current.exerciseIncrementKg ?? settings.defaultIncrementKg}
        last={data.lastBySlot.get(current.id) ?? []}
        change={data.openChanges.find((c) => c.slotId === current.id)}
        onChanged={reload}
        onComplete={(reps) => completeSet(current, reps)}
        onWarmup={async (weightKg, reps) => {
          await logWarmupSet(db, id, current, weightKg, reps);
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          reload();
        }}
        onCorrect={correctSet}
        onDelete={removeSet}
        onWeight={async (kg, todayOnly) => {
          if (todayOnly) await setWeightToday(db, id, current.id, kg);
          else {
            const own = current.todayOnly ? (current.routineWeightKg ?? null) : current.weightKg;
            if (current.todayOnly) await setWeightToday(db, id, current.id, undefined);
            if (kg !== own) await setSlotWeightManually(db, current.id, kg);
          }
          reload();
        }}
        onSkip={skip}
        canSkip={!loose && !current.extra}
        weightNote={
          loose || current.extra
            ? `también en «${data.routineNames.get(current.routineId) ?? 'su rutina'}»`
            : 'también para las próximas sesiones'
        }
      />
    );
  }

  return (
    <>
      <Stack.Screen options={{ title, headerRight: menuButton }} />
      <ExerciseList
        session={session}
        slots={slots}
        sets={sets}
        openChanges={data.openChanges}
        completedTitle={done}
        rest={
          session.restEndsAt
            ? {
                endsAt: session.restEndsAt,
                totalSeconds: restSecondsOf(slots.find((s) => s.id === session.currentSlotId), settings.restSecondsDefault),
                nextLabel: describeNext(restNext, slots, done),
                onOpen: () => setBrowsing(false),
              }
            : null
        }
        warmup={
          warming
            ? {
                startedAt: session.warmupStartedAt ?? session.startedAt,
                nextName: warmupNext?.exerciseName ?? null,
                onOpen: () => setBrowsing(false),
              }
            : null
        }
        onChoose={chooseSlot}
        onFinish={confirmFinish}
      />
    </>
  );
}

function ExerciseList({
  session,
  slots,
  sets,
  openChanges,
  rest,
  warmup,
  completedTitle,
  onChoose,
  onFinish,
}: {
  session: Session;
  slots: Slot[];
  sets: SetLog[];
  openChanges: WeightChange[];
  /** «Rutina completada», «Ejercicio completado» or «Ejercicios completados». */
  completedTitle: string;
  rest: { endsAt: number; totalSeconds: number; nextLabel: string; onOpen: () => void } | null;
  warmup: { startedAt: number; nextName: string | null; onOpen: () => void } | null;
  onChoose: (slotId: number) => void;
  onFinish: () => void;
}) {
  const planned = slots.map((s) => ({ slotId: s.id, sets: s.sets }));
  const nextId = nextPendingSlot(planned, sets, session.skippedSlotIds, null);
  const working = sets.filter((s) => !s.isWarmup).length;
  const allDone = nextId === null && working > 0;
  const elapsed = useNow(30_000) - session.startedAt;
  const doneCount = slots.filter((s) => setsDone(s.id, sets) >= s.sets).length;
  const totalSets = slots.reduce((sum, s) => sum + s.sets, 0);
  const nextSlot = slots.find((s) => s.id === nextId);

  const footer = (
    <BottomBar actionKey={warmup ? 'warmup' : rest ? 'rest' : allDone ? 'done' : nextSlot ? `next-${nextSlot.id}` : 'finish'}>
      {warmup ? (
        <WarmupBar {...warmup} />
      ) : rest ? (
        <RestBar {...rest} />
      ) : allDone ? (
        <Button size="xl" icon="flag-checkered" title="Terminar y ver resumen" onPress={onFinish} style={{ flex: 1 }} />
      ) : nextSlot ? (
        <Button
          size="xl"
          icon="play"
          title={`${setsDone(nextSlot.id, sets) > 0 ? 'Seguir' : 'Empezar'} · ${nextSlot.exerciseName}`}
          onPress={() => onChoose(nextSlot.id)}
          style={{ flex: 1 }}
        />
      ) : (
        <Button size="xl" icon="flag-checkered" title="Terminar entreno" onPress={onFinish} style={{ flex: 1 }} />
      )}
    </BottomBar>
  );

  return (
    <Screen footer={footer}>
      {allDone ? (
        <Card style={styles.completed}>
          <View style={styles.completedIcon}>
            <Icon name="check-bold" size={34} color={colors.onPrimary} />
          </View>
          <AppText variant="title">{completedTitle}</AppText>
          <AppText variant="secondary" style={{ textAlign: 'center' }}>
            {doneCount} {doneCount === 1 ? 'ejercicio' : 'ejercicios'} · {setsLabel(working)} · {formatMinutes(elapsed)}
          </AppText>
        </Card>
      ) : (
        <View style={{ gap: spacing.sm }}>
          <AppText variant="bodySm" tabular style={{ color: colors.muted }}>
            {formatMinutes(elapsed)} · {working} de {totalSets} series
          </AppText>
          <ProgressBar progress={working / Math.max(1, totalSets)} />
        </View>
      )}

      <ListGroup>
        {slots.map((slot) => {
          const done = setsDone(slot.id, sets);
          const complete = done >= slot.sets;
          const skippedSlot = session.skippedSlotIds.includes(slot.id);
          const warmupCount = sets.filter((s) => s.slotId === slot.id && s.isWarmup).length;
          const change = openChanges.find((c) => c.slotId === slot.id);
          const quiet = complete || skippedSlot;
          return (
            <ListRow
              key={slot.id}
              onPress={() => onChoose(slot.id)}
              chevron={false}
              left={complete ? <Icon name="check-circle" size={22} color={colors.primary} /> : null}
              title={
                <View style={styles.rowTitle}>
                  <AppText variant="rowTitle" style={[{ flexShrink: 1 }, quiet && { color: colors.muted }]} numberOfLines={2}>
                    {slot.exerciseName}
                  </AppText>
                  {slot.id === nextId && !rest && !warmup ? <Tag label="Siguiente" tone="success" /> : null}
                  {skippedSlot ? <Tag label="Para después" /> : null}
                  {slot.extra ? <Tag label="Solo hoy" /> : null}
                </View>
              }
              subtitle={
                <View>
                  <AppText variant="secondary" numberOfLines={1}>
                    {formatLoad(slot.weightKg, isBodyweight(slot), slot.exercisePair)}
                    {slot.todayOnly ? ' solo hoy' : ''} · {formatTarget(slot.target, slot.unit, slot.perSide)}
                    {warmupCount > 0 ? ` · ${warmupCount} aprox.` : ''}
                  </AppText>
                  {change && done === 0 ? <SuggestionLine change={change} readOnly /> : null}
                </View>
              }
              right={<SetDots done={done} total={slot.sets} />}
            />
          );
        })}
        {session.routineId !== null && !rest ? (
          <AddRow
            title="Añadir ejercicio solo hoy"
            onPress={() => router.push({ pathname: '/ejercicio-suelto', params: { sesion: String(session.id) } })}
          />
        ) : null}
        {session.routineId !== null ? (
          <AddRow
            title="Añadir ejercicio a la rutina"
            onPress={() => router.push({ pathname: '/ejercicios', params: { pickFor: String(session.routineId) } })}
          />
        ) : !rest ? (
          <AddRow
            title="Añadir otro ejercicio"
            onPress={() => router.push({ pathname: '/ejercicio-suelto', params: { sesion: String(session.id) } })}
          />
        ) : null}
      </ListGroup>
      {!allDone && working > 0 ? <Button size="lg" kind="secondary" title="Terminar entreno" onPress={onFinish} /> : null}
    </Screen>
  );
}

/** One dot per set (filled when done); with more than five, "2/3". */
function SetDots({ done, total }: { done: number; total: number }) {
  if (total > 5 || done > total) {
    return (
      <AppText variant="control" tabular weight="600">
        {`${done}/${total}`}
      </AppText>
    );
  }
  return (
    <View style={styles.dots} accessible accessibilityLabel={`${done} de ${total} series`}>
      {Array.from({ length: total }, (_, i) => (
        <View key={i} style={[styles.dot, i < done && styles.dotDone]} />
      ))}
    </View>
  );
}

/** The rest still counting while the list is open; tapping it goes back to the timer. */
function RestBar({ endsAt, totalSeconds, nextLabel, onOpen }: { endsAt: number; totalSeconds: number; nextLabel: string; onOpen: () => void }) {
  const remaining = endsAt - useNow(250);
  const over = remaining <= 0;
  const ink = over ? colors.primary : colors.text;
  return (
    <Pressable
      onPress={onOpen}
      style={[styles.restBar, over && { backgroundColor: colors.primaryTint }]}
      accessibilityRole="button"
      accessibilityLabel={over ? 'Descanso terminado' : `Descanso, quedan ${formatCountdown(remaining)}`}
      accessibilityHint="Vuelve al descanso">
      <Ring size={32} stroke={4} endsAt={endsAt} totalMs={totalSeconds * 1000} over={over} color={ink} />
      <View style={{ flex: 1 }}>
        <AppText variant="label" style={over ? { color: colors.primary } : undefined}>
          {over ? 'Descanso terminado' : 'Descanso'}
        </AppText>
        <AppText variant="bodySm" numberOfLines={1}>
          {nextLabel}
        </AppText>
      </View>
      <AppText variant="metric" tabular style={{ color: ink }}>
        {formatCountdown(remaining)}
      </AppText>
      <Icon name="chevron-right" size={20} color={colors.muted} />
    </Pressable>
  );
}

/** The warm-up still counting while the list is open; tapping it goes back to it. */
function WarmupBar({ startedAt, nextName, onOpen }: { startedAt: number; nextName: string | null; onOpen: () => void }) {
  const elapsed = formatClock(useNow(500) - startedAt);
  return (
    <Pressable
      onPress={onOpen}
      style={styles.restBar}
      accessibilityRole="button"
      accessibilityLabel={`Calentamiento, ${elapsed}`}
      accessibilityHint="Vuelve al calentamiento">
      <Icon name="timer-outline" size={28} color={colors.accent} />
      <View style={{ flex: 1 }}>
        <AppText variant="label">Calentamiento</AppText>
        {nextName ? (
          <AppText variant="bodySm" numberOfLines={1}>
            Siguiente: {nextName}
          </AppText>
        ) : null}
      </View>
      <AppText variant="metric" tabular style={{ color: colors.accent }}>
        {elapsed}
      </AppText>
      <Icon name="chevron-right" size={20} color={colors.muted} />
    </Pressable>
  );
}

/**
 * The stopwatch before the first exercise (PLAN.md §6.4): it counts up with no end, in blue (in
 * course, it does not count as training), where the rest has its ring, so that nothing moves when the
 * rest comes after. «Empezar» ends it and opens the first set.
 */
function WarmupView({
  startedAt,
  lastMs,
  nextSlot,
  nextMuscles,
  nextSlotDone,
  onBrowse,
  onStart,
}: {
  startedAt: number;
  /** The last warm-up of this routine. */
  lastMs: number | null;
  nextSlot: Slot | null;
  nextMuscles: ExerciseMuscles | undefined;
  nextSlotDone: number;
  /** To the list of exercises, to start with another one (1.8.1: nobody found it behind Back). */
  onBrowse: () => void;
  onStart: () => Promise<void>;
}) {
  const elapsed = useNow(500) - startedAt;
  const [starting, setStarting] = useState(false);
  const ringSize = 264;
  const start = async () => {
    setStarting(true);
    try {
      await onStart();
    } finally {
      setStarting(false);
    }
  };

  const footer = (
    <BottomBar actionKey="warmup">
      <Button
        size="xl"
        icon="play"
        title={nextSlot ? `Empezar · ${nextSlot.exerciseName}` : 'Ver ejercicios'}
        onPress={start}
        disabled={starting}
        style={{ flex: 1 }}
      />
    </BottomBar>
  );

  return (
    <Screen tight footer={footer}>
      <View style={styles.restTop}>
        <AppText variant="bodySm" weight="600" style={{ color: colors.muted }}>
          Calentamiento
        </AppText>
        <View style={{ width: ringSize, height: ringSize, alignItems: 'center', justifyContent: 'center' }}>
          <AppText
            variant="countdown"
            tabular
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.6}
            style={{ color: colors.accent, maxWidth: ringSize - 24 }}
            accessibilityLabel={`Calentamiento, ${formatClock(elapsed)}`}>
            {formatClock(elapsed)}
          </AppText>
          <AppText variant="secondary">{lastMs !== null ? `La última vez: ${formatMinutes(lastMs)}` : 'Calienta lo que necesites'}</AppText>
        </View>
      </View>

      {nextSlot ? (
        <ListGroup inset={ROW_ICON_INSET}>
          <ListRow
            left={<ExerciseIcon muscles={nextMuscles} />}
            title={
              <View style={{ gap: 2 }}>
                <View style={styles.nextHead}>
                  <AppText variant="label">Siguiente</AppText>
                  <ActionHint icon="swap-vertical" label="Cambiar" />
                </View>
                <AppText variant="rowTitle" numberOfLines={2}>
                  {nextSlot.exerciseName}
                </AppText>
              </View>
            }
            chevron={false}
            subtitle={`${nextSlotDone === 0 ? 'Primera serie' : `Serie ${nextSlotDone + 1} de ${nextSlot.sets}`} · ${formatLoad(
              nextSlot.weightKg,
              isBodyweight(nextSlot),
              nextSlot.exercisePair,
            )}`}
            onPress={onBrowse}
          />
        </ListGroup>
      ) : null}
    </Screen>
  );
}

/** Correcting a set already done: its reps (and its weight, in the summary). «Borrar» undoes from a Snackbar. */
function SetSheet({
  set,
  label,
  onClose,
  onSave,
  onDelete,
}: {
  set: SetLog | null;
  label: string;
  onClose: () => void;
  onSave: (set: SetLog, reps: number) => void;
  onDelete: (set: SetLog) => void;
}) {
  const [reps, setReps] = useState(set?.reps ?? 0);
  return (
    <Sheet
      visible={set !== null}
      title={set ? `Serie ${set.setIndex}` : ''}
      onClose={onClose}
      action={
        set ? (
          <Button
            kind="danger"
            icon="trash-can-outline"
            title="Borrar"
            onPress={() => {
              onClose();
              onDelete(set);
            }}
          />
        ) : null
      }>
      <AppText variant="label">{label}</AppText>
      <Stepper value={reps} onChange={setReps} min={1} />
      <Button
        size="lg"
        title="Guardar"
        disabled={!set || reps <= 0 || reps === set.reps}
        onPress={() => {
          if (set) onSave(set, reps);
          onClose();
        }}
      />
    </Sheet>
  );
}

type SheetState = { kind: 'set'; set: SetLog } | { kind: 'warmup'; set: SetLog | null } | { kind: 'weight' } | null;

function SetView({
  title,
  slot,
  slotSets,
  warmups,
  lastWarmups,
  increment,
  last,
  change,
  onChanged,
  onComplete,
  onWarmup,
  onCorrect,
  onDelete,
  onWeight,
  onSkip,
  canSkip,
  onBrowse,
  onList,
  onFinish,
  finishInSight,
  weightNote,
}: {
  title: string;
  slot: Slot;
  slotSets: SetLog[];
  warmups: SetLog[];
  lastWarmups: WarmupSet[];
  increment: number;
  last: number[];
  change?: WeightChange;
  onChanged: () => void;
  onComplete: (reps: number) => Promise<void>;
  onWarmup: (weightKg: number | null, reps: number) => Promise<void>;
  onCorrect: (set: SetLog, reps: number, weightKg?: number | null) => void;
  onDelete: (set: SetLog) => void;
  /** `todayOnly` (1.6.0): for this workout only; otherwise the slot's weight from now on. */
  onWeight: (kg: number | null, todayOnly: boolean) => Promise<void>;
  onSkip: () => void;
  /** A loose exercise is not skipped: going back drops it if it has no sets. */
  canSkip: boolean;
  /** To the list of exercises (what Back does), where there is one worth seeing: a routine. */
  onBrowse?: () => void;
  /** To the list in any workout, when the exercise turns out to be done (its sets were lowered). */
  onList: () => void;
  /** «Terminar entreno», once there is a set to keep: in the ⋮ and, with `finishInSight`, on the screen. */
  onFinish?: () => void;
  /** A loose exercise (1.8.2): it has no list button, and the five testers only found the way out with Back. */
  finishInSight: boolean;
  /** Where else the new weight applies: «también para las próximas sesiones» or the routine it belongs to. */
  weightNote: string;
}) {
  const db = useDb();
  const done = slotSets.length;
  const setNumber = done + 1;
  const extra = setNumber > slot.sets;
  const bodyweight = isBodyweight(slot);
  const repsLabel = `Repeticiones${slot.perSide ? ' por lado' : ''}`;
  // What was done last time in this set; without it (a new exercise), what the set before has just
  // been (1.8.1: after 10 reps, the second set started again at 8).
  const [reps, setReps] = useState(last[done] ?? slotSets[done - 1]?.reps ?? last[last.length - 1] ?? defaultReps(slot.target));
  const [sheet, setSheet] = useState<SheetState>(null);
  const [sheetReps, setSheetReps] = useState(0);
  const [sheetKg, setSheetKg] = useState(0);
  const [saving, setSaving] = useState(false);
  const [appliedChange, setAppliedChange] = useState<WeightChange | null>(null);
  const [weightMode, setWeightMode] = useState<WeightMode>('today');
  // Its sets lowered to what is already done (⋮ → «Editar series y peso»): the exercise is done,
  // not on a «Serie extra» nobody asked for (1.8.2). An extra set asked for starts as one.
  const [startedExtra] = useState(extra);
  const doneByEdit = extra && !startedExtra;
  useEffect(() => {
    if (doneByEdit) onList();
  }, [doneByEdit, onList]);
  // Decided once per set (it remounts after each one): the wide action only before the first set
  // and for a pending suggestion; otherwise the quiet line.
  const [prominent] = useState(() => done === 0 && change?.status === 'pending');
  // With a weight only for today, no suggestion: it is about the slot's own weight.
  const shown = slot.todayOnly ? null : (appliedChange ?? change ?? null);
  const ownKg = slot.todayOnly ? (slot.routineWeightKg ?? null) : slot.weightKg;
  const { fontScale } = useWindowDimensions();
  // Same height for «Peso corporal» and a number at any font size.
  const numberLine = type.numberL.lineHeight * Math.min(fontScale, maxFontScale.numberL ?? 1);
  const noLoad = bodyweight && !slot.weightKg;
  const weightLabel = bodyweight ? 'Lastre' : slot.exercisePair ? 'Cada mancuerna' : 'Peso';

  const apply = async () => {
    if (!shown) return;
    Haptics.selectionAsync();
    await applyChange(db, shown.id);
    setAppliedChange(shown);
    onChanged();
  };
  const undo = async () => {
    if (!appliedChange) return;
    Haptics.selectionAsync();
    await undoChange(db, appliedChange.id);
    setAppliedChange(null);
    onChanged();
  };

  const openWarmup = (set: SetLog | null) => {
    const proposal = set
      ? { weightKg: set.weightKg, reps: set.reps }
      : warmupProposal(warmups.length, slot.weightKg ?? 0, increment, lastWarmups);
    setSheetKg(proposal.weightKg ?? 0);
    setSheetReps(proposal.reps);
    setSheet({ kind: 'warmup', set });
  };
  const openWeight = () => {
    setSheetKg(slot.weightKg ?? 0);
    // «Solo hoy» first (1.8.2): in the middle of a workout that is what a change usually is, and
    // «Desde hoy» by default changed the routine without meaning to.
    setWeightMode('today');
    setSheet({ kind: 'weight' });
  };

  const submit = async () => {
    setSaving(true);
    try {
      await onComplete(reps);
    } finally {
      setSaving(false);
    }
  };

  const kgOrNull = (kg: number) => (kg > 0 ? kg : bodyweight ? null : 0);
  const loadText = (kg: number) => (kg > 0 ? formatKg(kg) : bodyweight ? 'Sin lastre' : formatKg(0));
  const lastSpoken = `Última vez: ${last.join(', ')}${last[done] !== undefined ? `. En esta serie, ${last[done]}` : ''}`;

  const menu = () =>
    showActions([
      ...(onBrowse ? [{ text: 'Ver todos los ejercicios', icon: 'format-list-bulleted' as const, onPress: onBrowse }] : []),
      ...(canSkip ? [{ text: 'Dejar para después', icon: 'skip-next-outline' as const, onPress: onSkip }] : []),
      ...(done > 0 ? [{ text: 'Añadir aproximación', icon: 'plus' as const, onPress: () => openWarmup(null) }] : []),
      {
        // A loose exercise in no routine has its own hidden slot: editing it is not editing a routine.
        text: slot.looseOnly ? 'Editar series y peso' : 'Editar ejercicio de la rutina',
        icon: 'pencil-outline',
        onPress: () => router.push(`/slot/${slot.id}`),
      },
      ...(onFinish ? [{ text: 'Terminar entreno', icon: 'flag-checkered' as const, onPress: onFinish }] : []),
    ]);

  const footer = (
    <BottomBar actionKey={`set-${slot.id}-${done}`} style={{ flexDirection: 'column', gap: spacing.md }}>
      <AppText variant="label" style={{ textAlign: 'center' }}>
        {repsLabel}
      </AppText>
      <Stepper big value={reps} onChange={setReps} min={1} />
      <Button size="xl" icon="check-bold" title={extra ? 'Serie extra hecha' : 'Serie hecha'} onPress={submit} disabled={saving || reps <= 0} />
    </BottomBar>
  );

  return (
    <>
      <Stack.Screen
        options={{
          title,
          headerRight: () => (
            <HeaderActions>
              {onBrowse ? <IconButton icon="format-list-bulleted" label="Ejercicios" onPress={onBrowse} /> : null}
              <IconButton icon="dots-vertical" label="Más acciones" onPress={menu} />
            </HeaderActions>
          ),
        }}
      />
      <Screen tight footer={footer}>
        <View style={{ gap: spacing.xs }}>
          <AppText variant="title" numberOfLines={2}>
            {slot.exerciseName}
          </AppText>
          <Row between>
            <AppText variant="bodySm" weight="600" style={[{ flexShrink: 1 }, extra && { color: colors.warning }]}>
              {extra ? `Serie extra ${setNumber}` : `Serie ${setNumber} de ${slot.sets}`}
            </AppText>
            {done === 0 ? (
              // The text button keeps its 44 dp touch box; the negative margin keeps the line at 20 dp.
              <View style={styles.inlineAction}>
                <Button kind="text" icon="plus" title="Aproximación" accessibilityLabel="Añadir aproximación" onPress={() => openWarmup(null)} />
              </View>
            ) : finishInSight && onFinish ? (
              <View style={styles.inlineAction}>
                <Button kind="text" icon="flag-checkered" title="Terminar" accessibilityLabel="Terminar entreno" onPress={onFinish} />
              </View>
            ) : null}
          </Row>
        </View>

        {warmups.length > 0 ? (
          // flexGrow 0: a ScrollView grows by default and would take the free height of the screen.
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={styles.warmups}>
            {warmups.map((w) => (
              <Pressable
                key={w.id}
                onPress={() => openWarmup(w)}
                style={styles.warmupPill}
                accessibilityRole="button"
                accessibilityLabel={`Aproximación ${w.setIndex}: ${loadText(w.weightKg ?? 0)} por ${w.reps}`}>
                <AppText variant="tag" style={{ color: colors.accent }}>
                  A{w.setIndex}
                </AppText>
                <AppText variant="bodySm" weight="600" tabular>
                  {loadText(w.weightKg ?? 0)} × {w.reps}
                </AppText>
              </Pressable>
            ))}
          </ScrollView>
        ) : null}

        <SetTracker planned={slot.sets} sets={slotSets} currentReps={reps} onOpen={(set) => setSheet({ kind: 'set', set })} />

        <ListGroup inset={0}>
          <View>
            <Pressable
              onPress={openWeight}
              android_ripple={{ color: colors.pressed }}
              style={styles.weightRow}
              accessibilityRole="button"
              accessibilityLabel={`${weightLabel}: ${noLoad ? 'peso corporal' : formatKg(slot.weightKg ?? 0)}${slot.todayOnly ? ', solo hoy' : ''}`}
              accessibilityHint={bodyweight ? 'Cambia el lastre' : 'Cambia el peso'}>
              <AppText variant="label">{weightLabel}</AppText>
              <View style={[styles.weightLine, { minHeight: numberLine }]}>
                {noLoad ? (
                  <AppText variant="title" numberOfLines={1} style={{ flex: 1 }}>
                    Peso corporal
                  </AppText>
                ) : (
                  <Value value={formatNumber(slot.weightKg ?? 0)} unit="kg" size="numberL" style={{ flex: 1 }} />
                )}
                {slot.todayOnly ? <Tag label="Solo hoy" /> : null}
                <ActionHint icon="pencil-outline" label="Cambiar" />
              </View>
            </Pressable>
            {shown ? (
              <View style={styles.suggestionSlot}>
                {prominent ? (
                  <SuggestionAction change={shown} applied={!!appliedChange} bodyweight={bodyweight} onApply={apply} onUndo={undo} />
                ) : (
                  <SuggestionLine change={shown} applied={!!appliedChange} onApply={apply} onUndo={undo} />
                )}
              </View>
            ) : null}
          </View>

          <View style={styles.infoGrid}>
            <InfoCell
              label="Objetivo"
              spoken={`Objetivo: ${spokenTarget(slot.target, slot.unit, slot.perSide)}`}
              caption={slot.perSide ? 'Por lado' : undefined}>
              <AppText variant="rowValue" tabular numberOfLines={2}>
                {capitalizeFirst(formatTarget(slot.target, slot.unit, false))}
              </AppText>
            </InfoCell>
            {last.length > 0 ? (
              <>
                <View style={styles.vDivider} />
                <InfoCell label="Última vez" spoken={lastSpoken}>
                  <AppText variant="rowValue" tabular numberOfLines={2} style={{ color: colors.muted }}>
                    {last.map((r, i) => (
                      <Fragment key={i}>
                        {i > 0 ? ' · ' : ''}
                        <AppText
                          variant="rowValue"
                          tabular
                          weight={i === done ? '700' : undefined}
                          style={{ color: i === done ? colors.text : colors.muted }}>
                          {r}
                        </AppText>
                      </Fragment>
                    ))}
                  </AppText>
                </InfoCell>
              </>
            ) : null}
          </View>

          {slot.note ? <NoteRow text={slot.note} /> : null}
        </ListGroup>
      </Screen>

      <SetSheet
        key={sheet?.kind === 'set' ? sheet.set.id : 'none'}
        set={sheet?.kind === 'set' ? sheet.set : null}
        label={repsLabel}
        onClose={() => setSheet(null)}
        onSave={(set, value) => onCorrect(set, value)}
        onDelete={onDelete}
      />

      <Sheet
        visible={sheet?.kind === 'warmup'}
        title={sheet?.kind === 'warmup' ? `Aproximación ${sheet.set ? sheet.set.setIndex : warmups.length + 1}` : ''}
        onClose={() => setSheet(null)}
        action={
          sheet?.kind === 'warmup' && sheet.set ? (
            <Button
              kind="danger"
              icon="trash-can-outline"
              title="Borrar"
              onPress={() => {
                const removed = sheet.set!;
                setSheet(null);
                onDelete(removed);
              }}
            />
          ) : null
        }>
        <View style={{ gap: spacing.sm }}>
          <AppText variant="label">{bodyweight ? 'Lastre' : 'Peso'}</AppText>
          <Stepper decimal value={sheetKg} onChange={setSheetKg} step={increment} format={loadText} />
        </View>
        <View style={{ gap: spacing.sm }}>
          <AppText variant="label">{repsLabel}</AppText>
          <Stepper value={sheetReps} onChange={setSheetReps} min={1} />
        </View>
        <Button
          size="lg"
          title="Guardar aproximación"
          disabled={sheetReps <= 0}
          onPress={async () => {
            const editing = sheet?.kind === 'warmup' ? sheet.set : null;
            setSheet(null);
            if (editing) onCorrect(editing, sheetReps, kgOrNull(sheetKg));
            else await onWarmup(kgOrNull(sheetKg), sheetReps);
          }}
        />
      </Sheet>

      <Sheet visible={sheet?.kind === 'weight'} title={bodyweight ? 'Cambiar lastre' : 'Cambiar peso'} onClose={() => setSheet(null)}>
        <Segmented options={WEIGHT_MODES} value={weightMode} onChange={setWeightMode} />
        <Stepper big decimal value={sheetKg} onChange={setSheetKg} step={increment} format={loadText} />
        {/* Room for the longer of the two texts: switching between them moved «−» and «+» under the finger. */}
        <AppText variant="caption" style={{ minHeight: type.caption.lineHeight * 3 }}>
          {(() => {
            if (weightMode === 'today') {
              const today = `Solo en este entreno: la próxima vez, otra vez ${loadText(ownKg ?? 0)}, y de hoy no saldrá sugerencia.`;
              return slot.exercisePair ? `De cada mancuerna. ${today}` : today;
            }
            return slot.exercisePair ? `De cada mancuerna; ${weightNote}` : capitalizeFirst(weightNote);
          })()}
        </AppText>
        <Button
          size="lg"
          title={`Guardar ${loadText(sheetKg)}`}
          disabled={
            weightMode === 'today'
              ? kgOrNull(sheetKg) === (slot.todayOnly ? slot.weightKg : ownKg)
              : kgOrNull(sheetKg) === ownKg && !slot.todayOnly
          }
          onPress={async () => {
            setSheet(null);
            await onWeight(kgOrNull(sheetKg), weightMode === 'today');
            // «Deshacer» would put back the weight from before the suggestion over this one.
            setAppliedChange(null);
          }}
        />
      </Sheet>
    </>
  );
}

/** «Cambiar peso» (1.6.0): the slot's weight from now on, or only for this workout. */
type WeightMode = 'from' | 'today';
const WEIGHT_MODES: { value: WeightMode; label: string }[] = [
  { value: 'today', label: 'Solo hoy' },
  { value: 'from', label: 'Desde hoy' },
];

/** A label over its value in the set card; one TalkBack stop. */
function InfoCell({ label, spoken, caption, children }: { label: string; spoken: string; caption?: string; children: ReactNode }) {
  return (
    <View style={styles.infoCell} accessible accessibilityLabel={spoken}>
      <AppText variant="label" numberOfLines={1}>
        {label}
      </AppText>
      {children}
      {caption ? <AppText variant="caption">{caption}</AppText> : null}
    </View>
  );
}

/** The routine note: two lines; only when it is longer, a chevron and a tap show it whole. */
function NoteRow({ text }: { text: string }) {
  const { fontScale } = useWindowDimensions();
  const [lines, setLines] = useState(0);
  const [open, setOpen] = useState(false);
  const long = lines > 2;
  // The icons stay centred on the first line.
  const firstLine = { height: type.bodySm.lineHeight * Math.min(fontScale, maxFontScale.bodySm ?? fontScale) };
  return (
    <Pressable
      onPress={long ? () => setOpen((o) => !o) : undefined}
      android_ripple={long ? { color: colors.pressed } : undefined}
      style={styles.noteRow}
      accessibilityRole={long ? 'button' : undefined}
      accessibilityState={long ? { expanded: open } : undefined}
      accessibilityLabel={`Nota: ${text}`}
      accessibilityHint={long ? (open ? 'Recoge la nota' : 'Muestra la nota entera') : undefined}>
      <View style={[styles.noteSide, firstLine]}>
        <Icon name="note-text-outline" size={20} color={colors.muted} />
      </View>
      <View style={{ flex: 1 }}>
        <AppText variant="bodySm" numberOfLines={open ? undefined : 2}>
          {text}
        </AppText>
        {/* Android reports only the visible lines of a clamped text: an invisible full copy counts them. */}
        <View style={styles.measure} pointerEvents="none" importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
          <AppText variant="bodySm" onTextLayout={(e) => setLines(e.nativeEvent.lines.length)}>
            {text}
          </AppText>
        </View>
      </View>
      {long ? (
        <View style={[styles.noteSide, firstLine]}>
          <Icon name={open ? 'chevron-up' : 'chevron-down'} size={20} color={colors.muted} />
        </View>
      ) : null}
    </Pressable>
  );
}

/**
 * One cell per planned set, plus the extra ones: done (its reps and a check), the current one
 * (the reps of the stepper, live) and the ones left («–»). Tapping a done one opens its correction.
 */
function SetTracker({
  planned,
  sets,
  currentReps,
  onOpen,
}: {
  planned: number;
  sets: SetLog[];
  currentReps: number;
  onOpen: (set: SetLog) => void;
}) {
  const count = Math.max(planned, sets.length + 1);
  // At least 3 columns (1–2 sets keep a normal width), at most 6 (more wrap to a new row).
  const columns = Math.min(6, Math.max(3, count));
  const cells = Array.from({ length: count }, (_, i) => {
    const set = sets[i];
    const label = i >= planned ? 'Extra' : `S${i + 1}`;
    if (set) {
      return (
        <Pressable
          key={i}
          onPress={() => onOpen(set)}
          style={[styles.cell, styles.cellDone]}
          accessibilityRole="button"
          accessibilityLabel={`Serie ${i + 1}: ${set.reps} repeticiones, hecha`}
          accessibilityHint="Toca para corregirla">
          <AppText variant="tag" maxFontSizeMultiplier={CELL_MAX_SCALE}>
            {label}
          </AppText>
          <View style={styles.cellValue}>
            <AppText variant="rowValue" tabular maxFontSizeMultiplier={CELL_MAX_SCALE}>
              {set.reps}
            </AppText>
            <Icon name="check" size={14} color={colors.primary} />
          </View>
        </Pressable>
      );
    }
    const isCurrent = i === sets.length;
    return (
      <View
        key={i}
        style={[styles.cell, isCurrent ? styles.cellCurrent : styles.cellPending]}
        accessible
        accessibilityLabel={isCurrent ? `Serie ${i + 1}: ${currentReps} repeticiones, en curso` : `Serie ${i + 1}, pendiente`}>
        <AppText variant="tag" maxFontSizeMultiplier={CELL_MAX_SCALE} style={{ color: isCurrent ? colors.primary : colors.muted }}>
          {label}
        </AppText>
        <AppText variant="rowValue" tabular maxFontSizeMultiplier={CELL_MAX_SCALE} style={{ color: isCurrent ? colors.primary : colors.muted }}>
          {isCurrent ? currentReps : '–'}
        </AppText>
      </View>
    );
  });
  const rows: ReactNode[][] = [];
  for (let i = 0; i < count; i += columns) rows.push(cells.slice(i, i + columns));
  return (
    <View style={styles.tracker}>
      {rows.map((row, r) => (
        <View key={r} style={styles.trackerRow}>
          {row}
          {Array.from({ length: columns - row.length }, (_, k) => (
            <View key={`spacer-${k}`} style={styles.cellSpacer} />
          ))}
        </View>
      ))}
    </View>
  );
}

function RestView({
  endsAt,
  totalSeconds,
  next,
  nextSlot,
  nextMuscles,
  nextSlotDone,
  onBrowse,
  lastSet,
  lastSlot,
  lastIsRecord,
  onCorrect,
  onDelete,
  onAdjust,
  onContinue,
  oneMore,
  askOverlay,
  onGrantOverlay,
  onDeclineOverlay,
}: {
  endsAt: number;
  totalSeconds: number;
  next: NextStep;
  nextSlot: Slot | null;
  /** For the icon of the next exercise, in the place of an arrow that said nothing «Siguiente» does not. */
  nextMuscles: ExerciseMuscles | undefined;
  /** Sets already done of the next exercise: one left half done does not start at «Primera serie». */
  nextSlotDone: number;
  /** To the list of exercises, to go on with another one. */
  onBrowse: () => void;
  lastSet: SetLog | null;
  lastSlot: Slot | undefined;
  /** That set beat the best of its exercise (1.4.10). */
  lastIsRecord: boolean;
  onCorrect: (set: SetLog, reps: number) => void;
  onDelete: (set: SetLog) => void;
  onAdjust: (deltaSeconds: number) => void;
  onContinue: () => void;
  /** After the last set of an exercise (1.5.4): one more of it before the next. */
  oneMore: { name: string; onPress: () => void } | null;
  askOverlay: boolean;
  onGrantOverlay: () => void;
  onDeclineOverlay: () => void;
}) {
  const now = useNow(250);
  const remaining = endsAt - now;
  const over = remaining <= 0;
  const buzzed = useRef(false);
  const [correcting, setCorrecting] = useState<SetLog | null>(null);

  useEffect(() => {
    if (over && !buzzed.current) {
      buzzed.current = true;
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    }
  }, [over]);

  const continueLabel =
    next.kind === 'next_set'
      ? next.setNumber === 1
        ? 'Empezar ejercicio'
        : 'Siguiente serie'
      : next.kind === 'next_exercise'
        ? 'Siguiente ejercicio'
        : 'Terminar';
  const nextSetNumber = next.kind === 'next_set' ? next.setNumber : nextSlotDone + 1;
  const nextSetLabel =
    next.kind === 'next_exercise' && nextSetNumber === 1
      ? 'Primera serie'
      : nextSlot && nextSetNumber > nextSlot.sets
        ? 'Serie extra'
        : `Serie ${nextSetNumber} de ${nextSlot?.sets ?? 0}`;
  const ringSize = 264;
  const ink = over ? colors.primary : colors.text;

  // «Saltar descanso» and the action that replaces it at 0 take exactly the same place.
  const footer = (
    <BottomBar actionKey={over ? 'next' : 'skip'} style={{ flexDirection: 'column', gap: spacing.md }}>
      <View style={{ flexDirection: 'row', gap: spacing.md }}>
        <Button size="lg" kind="secondary" title="−30 s" onPress={() => onAdjust(-30)} disabled={over} style={{ flex: 1 }} />
        <Button size="lg" kind="secondary" title="+30 s" onPress={() => onAdjust(30)} disabled={over} style={{ flex: 1 }} />
      </View>
      <Button
        size="xl"
        kind={over ? 'primary' : 'secondary'}
        icon={over ? 'play' : 'skip-next'}
        title={over ? continueLabel : 'Saltar descanso'}
        onPress={onContinue}
      />
    </BottomBar>
  );

  return (
    <Screen tight footer={footer}>
      <View style={styles.restTop}>
        <AppText variant="bodySm" weight="600" style={{ color: over ? colors.primary : colors.muted }}>
          {over ? 'Descanso terminado' : 'Descanso'}
        </AppText>
        <View style={{ width: ringSize, height: ringSize, alignItems: 'center', justifyContent: 'center' }}>
          <View style={StyleSheet.absoluteFill}>
            <Ring size={ringSize} stroke={10} endsAt={endsAt} totalMs={totalSeconds * 1000} over={over} color={ink} />
          </View>
          <AppText
            variant="countdown"
            tabular
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.8}
            style={{ color: ink, maxWidth: ringSize - 40 }}>
            {formatCountdown(remaining)}
          </AppText>
          {over ? (
            <AppText variant="metricSm" tabular style={{ color: colors.warning }}>
              +{formatCountdown(-remaining)}
            </AppText>
          ) : (
            <AppText variant="secondary">de {formatCountdown(totalSeconds * 1000)}</AppText>
          )}
        </View>
      </View>

      {/* What was done (tap to correct it, without stopping the rest) and what comes next. */}
      <ListGroup inset={ROW_ICON_INSET}>
        {lastSet && lastSlot ? (
          <ListRow
            onPress={() => setCorrecting(lastSet)}
            chevron={false}
            left={<RowIcon name="check" color={colors.primary} tint={colors.primaryTint} />}
            title={`Serie ${lastSet.setIndex} hecha`}
            subtitle={`${formatLoad(lastSet.weightKg, isBodyweight(lastSlot), lastSlot.exercisePair)} × ${lastSet.reps}`}
            right={
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
                {lastIsRecord ? <Tag label="Récord" tone="success" /> : null}
                <Icon name="pencil-outline" size={20} color={colors.muted} />
              </View>
            }
          />
        ) : null}
        {nextSlot ? (
          <ListRow
            left={<ExerciseIcon muscles={nextMuscles} />}
            title={
              <View style={{ gap: 2 }}>
                <View style={styles.nextHead}>
                  <AppText variant="label">Siguiente</AppText>
                  <ActionHint icon="swap-vertical" label="Cambiar" />
                </View>
                <AppText variant="rowTitle" numberOfLines={2}>
                  {nextSlot.exerciseName}
                </AppText>
              </View>
            }
            chevron={false}
            subtitle={`${nextSetLabel} · ${formatLoad(
              nextSlot.weightKg,
              isBodyweight(nextSlot),
              nextSlot.exercisePair,
            )}`}
            onPress={onBrowse}
          />
        ) : (
          <ListRow left={<RowIcon name="flag-checkered" color={colors.muted} />} title="Era la última serie" />
        )}
      </ListGroup>

      {oneMore ? (
        // Small on purpose: it is seldom used, and the rest is what the screen is about.
        <View style={styles.oneMore}>
          <Button
            kind="text"
            icon="plus"
            title="Una serie más"
            accessibilityLabel={`Una serie más de ${oneMore.name}`}
            onPress={oneMore.onPress}
          />
        </View>
      ) : null}

      {askOverlay ? (
        <ListGroup>
          <View style={styles.noticeRow}>
            <AppText variant="bodySm" style={{ flex: 1 }}>
              Burbuja con el descanso fuera de la app
            </AppText>
            <Button kind="text" title="Dar permiso" onPress={onGrantOverlay} />
            <IconButton icon="close" label="No, gracias" onPress={onDeclineOverlay} size={20} color={colors.muted} />
          </View>
        </ListGroup>
      ) : null}

      <SetSheet
        key={correcting?.id ?? 'none'}
        set={correcting}
        label={`Repeticiones${lastSlot?.perSide ? ' por lado' : ''}`}
        onClose={() => setCorrecting(null)}
        onSave={onCorrect}
        onDelete={onDelete}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  completed: { alignItems: 'center', gap: spacing.md, paddingVertical: spacing.xl },
  completedIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowTitle: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  dots: { flexDirection: 'row', gap: 4 },
  dot: { width: 8, height: 8, borderRadius: 4, borderWidth: 1.5, borderColor: colors.border },
  dotDone: { backgroundColor: colors.primary, borderColor: colors.primary },
  // «Cambiar» next to «Siguiente»: as the row's `right` it left no room for the weight of the next set.
  nextHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  restBar: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 64,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.cardAlt,
  },
  warmups: { gap: spacing.sm },
  warmupPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    height: 40,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.accentTint,
  },
  tracker: { gap: spacing.sm },
  trackerRow: { flexDirection: 'row', gap: spacing.sm },
  cell: { flex: 1, minHeight: 48, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  cellSpacer: { flex: 1 },
  cellDone: { backgroundColor: colors.cardAlt },
  cellCurrent: { backgroundColor: colors.primaryTint },
  cellPending: { borderWidth: 1, borderColor: colors.border },
  cellValue: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  inlineAction: { marginVertical: -spacing.md },
  // In line with the texts of the rows above (the text button has its own padding).
  oneMore: { alignSelf: 'flex-start', marginTop: -spacing.sm },
  weightRow: { paddingHorizontal: spacing.lg, paddingVertical: spacing.md, gap: 2 },
  weightLine: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  suggestionSlot: { paddingHorizontal: spacing.lg, paddingBottom: spacing.md },
  infoGrid: { flexDirection: 'row', alignItems: 'stretch' },
  infoCell: { flex: 1, gap: 2, paddingVertical: spacing.md, paddingHorizontal: spacing.lg },
  vDivider: { width: StyleSheet.hairlineWidth, backgroundColor: colors.border },
  noteRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  noteSide: { justifyContent: 'center' },
  measure: { position: 'absolute', top: 0, left: 0, right: 0, opacity: 0 },
  restTop: { alignItems: 'center', gap: spacing.md, paddingTop: spacing.sm },
  noticeRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 56, paddingLeft: spacing.lg, paddingRight: spacing.xs },
});
