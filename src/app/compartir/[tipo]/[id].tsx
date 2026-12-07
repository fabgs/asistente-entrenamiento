import { useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { ActivityIndicator, Image, Linking, Modal, Platform, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import {
  GestureDetector,
  GestureHandlerRootView,
  usePanGesture,
  usePinchGesture,
  useSimultaneousGestures,
  useTapGesture,
} from 'react-native-gesture-handler';
import { useSharedValue, type SharedValue } from 'react-native-reanimated';
import { initialWindowMetrics, SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, Pattern, Rect } from 'react-native-svg';
import { showSnackbar } from '@/components/Dialog';
import { WalkStory, WorkoutStory, type StoryExercise, type StoryFigure, type StoryFormat, type StoryStyle } from '@/components/ShareCard';
import { straightSpeed } from '@/components/Sprint';
import { AppText, BottomBar, Button, EmptyState, Loading, Screen, Segmented, TextField } from '@/components/ui';
import { getCardioSession, setCardioTitle } from '@/db/repositories/cardioSessions';
import { listPhotos, type Photo } from '@/db/repositories/photos';
import { getSlot, isBodyweight, type Slot } from '@/db/repositories/routines';
import { getSession, listSets, setSessionTitle } from '@/db/repositories/sessions';
import { getSettings } from '@/db/repositories/settings';
import { durationParts, formatLoad, formatLongDate, formatNumber, formatSetValues, formatSprintTime, formatTimeRange, NBSP, workoutTitle } from '@/domain/format';
import type { RepUnit } from '@/domain/types';
import { activeMs } from '@/domain/gps';
import { parseLocalDate } from '@/domain/schedule';
import { splitUnit, volumeOf } from '@/domain/progress';
import { bestSprint, lapRows } from '@/domain/sprint';
import { walkMetric, walkSnapshot } from '@/domain/walkStats';
import { useDb, useLoader } from '@/hooks/data';
import { useLayoutSize } from '@/hooks/layout';
import { canLoadMapTiles } from '@/services/network';
import { isOnPhone, photoUri } from '@/services/photos';
import { CENTERED, dragFrame, zoomFrame, type PhotoFrame } from '@/domain/zoom';
import { layoutSize, PORTRAIT_PX, saveViewToGallery, shareViewAsImage, SQUARE_PX, STICKER_PX, STORY_PX } from '@/services/shareImage';
import { colors, radius, spacing } from '@/theme';

const LOOKS: { value: StoryStyle; label: string }[] = [
  { value: 'mapa', label: 'Mapa' },
  { value: 'foto', label: 'Foto' },
  { value: 'oscuro', label: 'Oscuro' },
  { value: 'transparente', label: 'Sin fondo' },
];
// Without the ratio (9:16, 4:5, 1:1): three of them do not fit with a large font, and the preview shows the shape.
const FORMATS: { value: StoryFormat; label: string }[] = [
  { value: 'story', label: 'Historia' },
  { value: 'portrait', label: 'Vertical' },
  { value: 'square', label: 'Cuadrado' },
];
const FORMAT_PX = { story: STORY_PX, portrait: PORTRAIT_PX, square: SQUARE_PX };
const TITLE_MAX = 40;
const THUMB = 56;
/** Height the preview leaves to the rest of the screen (header, controls and bottom bar). */
const CONTROLS_HEIGHT = 390;
/** What the format and photo rows add to it, with the gap above each one. */
const FORMAT_ROW = 72;
const PHOTO_ROW = THUMB + 24;
/** What «Encuadrar la foto» takes under the preview, beyond the line of text of the other looks. */
const FRAMING_ROW = 36;

/** "3 × 12 · 35 kg" when every set had the same reps, "12, 11, 10 · 35 kg" when not; "2 × 45 s" for a hold. */
/** The duration with its units smaller than its figures, like «4220 kg» next to it. */
const durationFigure = (ms: number): StoryFigure => ({ label: 'Duración', value: '', parts: durationParts(ms) });

function exerciseDetail(reps: number[], load: string, unit: RepUnit): string {
  const same = reps.every((r) => r === reps[0]);
  return `${same ? `${reps.length} × ${formatSetValues([reps[0]], unit)}` : formatSetValues(reps, unit)} · ${load}`;
}

/** Image of a walk or a workout to share (Instagram story size), with an editable title. */
export default function ShareScreen() {
  const { tipo, id } = useLocalSearchParams<{ tipo: string; id: string }>();
  const sessionId = Number(id);
  const isWalk = tipo === 'cardio';
  const db = useDb();
  const card = useRef<ComponentRef<typeof View>>(null);
  const { width: screenW, height: screenH } = useWindowDimensions();
  const [title, setTitle] = useState<string | null>(null);
  // null until chosen: with photos the image starts with one of them.
  const [look, setLook] = useState<StoryStyle | null>(null);
  const [format, setFormat] = useState<StoryFormat>('story');
  const [photoId, setPhotoId] = useState<number | null>(null);
  const frame = useSharedValue<PhotoFrame>(CENTERED);
  // A new photo, look or format starts centred.
  useEffect(() => {
    frame.set(CENTERED);
  }, [frame, photoId, look, format]);
  // What is drawn and ready to capture: the map's tiles or the photo have loaded for this key.
  const [ready, setReady] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // The photo is framed on its own screen (1.6.5), over this one.
  const [framing, setFraming] = useState(false);
  // null while checking; without internet the map look cannot be drawn.
  const [online, setOnline] = useState<boolean | null>(null);

  useEffect(() => {
    if (!isWalk) return;
    let alive = true;
    canLoadMapTiles().then((ok) => {
      if (alive) setOnline(ok);
    });
    return () => {
      alive = false;
    };
  }, [isWalk]);

  const { data } = useLoader(async (db) => {
    const photos = (await listPhotos(db, { kind: isWalk ? 'cardio' : 'workout', id: sessionId })).filter(isOnPhone);
    if (isWalk) {
      const session = await getCardioSession(db, sessionId);
      if (!session) return null;
      const subtitle = `${formatLongDate(parseLocalDate(session.date))} · ${formatTimeRange(session.startedAt, session.finishedAt ?? session.startedAt)}`;
      if (session.tracking === 'sprint') {
        // Like a workout: the figures, then a row per sprint. Only what counts (1.5.2): the times
        // and, with a straight, the speed over it; nothing the GPS measured.
        const rows = lapRows(session.laps);
        const straightM = session.sprint?.straightM ?? null;
        const best = bestSprint(rows, straightM);
        const fig = (label: string, text: string): StoryFigure => ({ label, ...splitUnit(text) });
        return {
          kind: 'sprint' as const,
          photos,
          defaultTitle: session.name,
          title: session.title ?? '',
          subtitle,
          figures: [
            straightM !== null ? fig('Sprints', `${rows.length} × ${straightM}${NBSP}m`) : { label: 'Sprints', value: String(rows.length) },
            ...(best ? [fig('Mejor', formatSprintTime(best.timeMs))] : []),
            best?.speedMs != null
              ? fig('Vel. media', straightSpeed(straightM!, best.timeMs))
              : durationFigure(activeMs(session, session.finishedAt ?? session.startedAt)),
          ],
          exercises: rows.map(
            (r): StoryExercise => ({
              name: `Sprint ${r.number}`,
              detail: straightM !== null ? `${formatSprintTime(r.timeMs)} · ${straightSpeed(straightM, r.timeMs)}` : formatSprintTime(r.timeMs),
            }),
          ),
        };
      }
      const walk = walkSnapshot(session, null, 0);
      const unit = (await getSettings(db)).distanceUnit;
      const climb = walk.numbers.climbM ?? 0;
      return {
        kind: 'walk' as const,
        photos,
        defaultTitle: session.name,
        title: session.title ?? '',
        subtitle,
        segments: walk.segments,
        figures: (['distance', 'time', 'avgPace', climb > 20 ? 'climb' : 'avgSpeed'] as const).map(
          (m): StoryFigure => walkMetric(m, walk.numbers, unit),
        ),
      };
    }
    const session = await getSession(db, sessionId);
    if (!session) return null;
    const sets = (await listSets(db, sessionId)).filter((s) => !s.isWarmup);
    const slots: Slot[] = [];
    for (const slotId of [...new Set(sets.map((s) => s.slotId))]) {
      const slot = slotId === null ? null : await getSlot(db, slotId);
      if (slot) slots.push(slot);
    }
    const volume = slots.reduce(
      (sum, slot) => (slot.unit === 'seconds' ? sum : sum + volumeOf(sets.filter((s) => s.slotId === slot.id), slot.exercisePair)),
      0,
    );
    return {
      kind: 'workout' as const,
      photos,
      defaultTitle: workoutTitle({ ...session, title: null }),
      title: session.title ?? '',
      // An imported session was stored with a made-up hour: neither its time nor its duration are real.
      subtitle: `${formatLongDate(new Date(session.startedAt))}${session.finishedAt && !session.imported ? ` · ${formatTimeRange(session.startedAt, session.finishedAt)}` : ''}`,
      figures: [
        session.finishedAt && !session.imported ? durationFigure(session.finishedAt - session.startedAt) : { label: 'Duración', value: '–' },
        { label: 'Series', value: String(sets.length) },
        { label: 'Volumen', value: formatNumber(volume, 0), unit: 'kg' },
      ] as StoryFigure[],
      exercises: slots.map((slot): StoryExercise => {
        const own = sets.filter((s) => s.slotId === slot.id);
        return {
          name: slot.exerciseName,
          detail: exerciseDetail(
            own.map((s) => s.reps),
            formatLoad(own[0]?.weightKg ?? null, isBodyweight(slot), slot.exercisePair),
            slot.unit,
          ),
        };
      }),
    };
  });

  if (data === undefined) return <Loading />;
  if (data === null) {
    return <EmptyState icon="image-off-outline" title="No se encontró esta sesión" text="Puede que se borrara." />;
  }

  const typed = title ?? data.title;
  const shownTitle = typed.trim() || data.defaultTitle;
  const hasMap = data.kind === 'walk' && data.segments.length > 0;
  const hasPhotos = data.photos.length > 0;
  const wanted: StoryStyle = look ?? (hasPhotos ? 'foto' : hasMap ? 'mapa' : 'oscuro');
  const shownLook: StoryStyle =
    (wanted === 'mapa' && (!hasMap || online === false)) || (wanted === 'foto' && !hasPhotos) ? 'oscuro' : wanted;
  const sticker = shownLook === 'transparente';
  const photo: Photo | undefined = data.photos.find((p) => p.id === photoId) ?? data.photos[0];
  const choosingPhoto = shownLook === 'foto' && data.photos.length > 1;
  const px = sticker ? STICKER_PX : FORMAT_PX[format];
  const size = layoutSize(px);
  // The preview takes the free height between the controls and the bottom bar.
  const free = screenH - CONTROLS_HEIGHT - (sticker ? 0 : FORMAT_ROW) - (choosingPhoto ? PHOTO_ROW : 0) - (shownLook === 'foto' ? FRAMING_ROW : 0);
  const scale = Math.min((screenW - 2 * spacing.lg) / size.width, free / size.height);
  const looks = LOOKS.filter((l) => (l.value === 'mapa' ? hasMap : l.value === 'foto' ? hasPhotos : true)).map((l) =>
    l.value === 'mapa' ? { ...l, disabled: online === false } : l,
  );
  // A new look, format or photo draws again: capturing waits until its tiles or photo have loaded.
  const drawKey = `${shownLook}:${format}:${shownLook === 'foto' ? photo?.id : ''}`;
  const waiting = (shownLook === 'mapa' || shownLook === 'foto') && ready !== drawKey;
  const markReady = () => setReady(drawKey);

  const storyPhoto = shownLook === 'foto' && photo ? { uri: photoUri(photo.file), width: photo.width, height: photo.height, frame } : null;
  const fileName = `entreno-${tipo}-${sessionId}`;

  const run = async (action: 'save' | 'share') => {
    setBusy(true);
    try {
      if (typed.trim() !== data.title) {
        if (data.kind === 'workout') await setSessionTitle(db, sessionId, typed);
        else await setCardioTitle(db, sessionId, typed);
      }
      if (action === 'share') {
        await shareViewAsImage(card, fileName, px);
      } else if ((await saveViewToGallery(card, fileName, px)) === 'saved') {
        showSnackbar('Imagen guardada en la galería');
      } else {
        showSnackbar('Sin permiso para guardar', { label: 'Ajustes', onPress: () => Linking.openSettings() });
      }
    } catch (e) {
      console.warn('Could not create the image', e);
      showSnackbar('No se pudo crear la imagen', { label: 'Reintentar', onPress: () => run(action) });
    } finally {
      setBusy(false);
    }
  };

  const footer = (
    <BottomBar>
      <Button
        size="lg"
        kind="secondary"
        icon="download-outline"
        title="Guardar"
        onPress={() => run('save')}
        disabled={busy || waiting}
        style={{ flex: 1 }}
      />
      <Button size="lg" icon="share-variant" title="Compartir" onPress={() => run('share')} disabled={busy || waiting} style={{ flex: 1 }} />
    </BottomBar>
  );

  // The image itself: the one of this screen is the one captured; the framing screen draws another.
  const story = (captured: boolean) =>
    data.kind === 'walk' ? (
      <WalkStory
        key={drawKey}
        ref={captured ? card : undefined}
        width={size.width}
        look={shownLook}
        format={format}
        title={shownTitle}
        subtitle={data.subtitle}
        segments={data.segments}
        figures={data.figures}
        photo={storyPhoto}
        onMapReady={captured ? markReady : undefined}
        onPhotoReady={captured ? markReady : undefined}
        drawnScale={scale}
      />
    ) : (
      <WorkoutStory
        key={drawKey}
        ref={captured ? card : undefined}
        width={size.width}
        look={shownLook}
        format={format}
        title={shownTitle}
        subtitle={data.subtitle}
        figures={data.figures}
        exercises={data.exercises}
        photo={storyPhoto}
        onPhotoReady={captured ? markReady : undefined}
      />
    );

  const preview = (
    <Scaled
      box={size}
      scale={scale}
      under={sticker ? <Checkerboard width={size.width * scale} height={size.height * scale} /> : null}
      over={
        busy || waiting ? (
          <View style={styles.preparing}>
            <ActivityIndicator color={colors.primary} />
            <AppText variant="caption" style={{ color: colors.text }}>
              {busy ? 'Preparando la imagen…' : shownLook === 'foto' ? 'Cargando la foto…' : 'Cargando el mapa…'}
            </AppText>
          </View>
        ) : null
      }>
      {story(true)}
    </Scaled>
  );
  return (
    <Screen footer={footer}>
      <TextField
        label="Título"
        value={typed}
        onChangeText={setTitle}
        placeholder={data.defaultTitle}
        maxLength={TITLE_MAX}
      />
      <View style={{ gap: spacing.xs }}>
        <Segmented options={looks} value={shownLook} onChange={setLook} />
        {hasMap && online === false ? <AppText variant="caption">Sin conexión: el estilo Mapa necesita internet</AppText> : null}
      </View>
      {sticker ? null : <Segmented options={FORMATS} value={format} onChange={setFormat} />}
      {choosingPhoto ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.sm }}>
          {data.photos.map((p, i) => {
            const on = p.id === photo?.id;
            return (
              <Pressable
                key={p.id}
                onPress={() => setPhotoId(p.id)}
                accessibilityRole="radio"
                accessibilityState={{ selected: on }}
                accessibilityLabel={`Foto ${i + 1} de ${data.photos.length}`}
                style={[styles.thumb, on && styles.thumbOn]}>
                <Image source={{ uri: photoUri(p.file) }} style={styles.thumbImage} resizeMode="cover" resizeMethod="resize" />
              </Pressable>
            );
          })}
        </ScrollView>
      ) : null}

      <View style={{ gap: spacing.sm }}>
        {storyPhoto ? (
          // Here the fingers scroll the screen (1.6.5): moving the photo under them fought with it.
          <Pressable onPress={() => setFraming(true)} accessibilityRole="button" accessibilityLabel="Encuadrar la foto">
            {preview}
          </Pressable>
        ) : (
          preview
        )}
        {storyPhoto ? (
          <Button
            kind="text"
            icon="crop"
            title="Encuadrar la foto"
            onPress={() => setFraming(true)}
            disabled={busy || waiting}
            style={{ alignSelf: 'center' }}
          />
        ) : null}
        {sticker ? (
          <AppText variant="caption" style={{ textAlign: 'center' }}>
            Para ponerla encima de una foto, añádela como pegatina desde la galería
          </AppText>
        ) : null}
      </View>
      {storyPhoto ? (
        <FramingScreen visible={framing} onClose={() => setFraming(false)} frame={frame} photo={storyPhoto} box={size}>
          {story(false)}
        </FramingScreen>
      ) : null}
    </Screen>
  );
}

/** The image at its size, drawn smaller: `scale` of it, in a box of what it then takes. `under` and `over` are not scaled. */
function Scaled({
  box,
  scale,
  under,
  over,
  children,
}: {
  box: { width: number; height: number };
  scale: number;
  under?: ReactNode;
  over?: ReactNode;
  children: ReactNode;
}) {
  return (
    <View style={[styles.preview, { width: box.width * scale, height: box.height * scale }]}>
      {under}
      <View style={{ width: box.width, height: box.height, transform: [{ scale }], transformOrigin: 'top left' }}>{children}</View>
      {over}
    </View>
  );
}

/**
 * «Encuadrar la foto» (1.6.5): the image as large as the screen lets it, and the whole screen moves
 * and zooms its photo. Until then it was done on the small preview, inside the scroll of the screen:
 * a pinch that left the image scrolled the page (seen by the user on Android). The frame is the same
 * shared value, so the preview behind is already as it was left.
 */
function FramingScreen({
  visible,
  onClose,
  ...body
}: {
  visible: boolean;
  onClose: () => void;
  frame: SharedValue<PhotoFrame>;
  photo: { width: number; height: number };
  box: { width: number; height: number };
  children: ReactNode;
}) {
  const content = <FramingBody onClose={onClose} {...body} />;
  return (
    <Modal visible={visible} animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      {/* iOS: the modal measures its own safe area, as the sheets do. */}
      {Platform.OS === 'ios' ? <SafeAreaProvider initialMetrics={initialWindowMetrics}>{content}</SafeAreaProvider> : content}
    </Modal>
  );
}

function FramingBody({
  onClose,
  frame,
  photo,
  box,
  children,
}: {
  onClose: () => void;
  frame: SharedValue<PhotoFrame>;
  photo: { width: number; height: number };
  box: { width: number; height: number };
  children: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const { ref, onLayout, width, height } = useLayoutSize();
  const scale = Math.min((width - 2 * spacing.lg) / box.width, height / box.height);
  return (
    <View style={[styles.framing, { paddingTop: insets.top + spacing.md, paddingBottom: Math.max(insets.bottom, spacing.md) }]}>
      {/* Everything above the buttons takes the fingers, the title and the hint too. */}
      <PhotoFraming frame={frame} photo={photo} box={box} scale={scale}>
        <View style={styles.framingArea}>
          <AppText variant="heading" style={{ textAlign: 'center' }} accessibilityRole="header">
            Encuadrar la foto
          </AppText>
          <View ref={ref} onLayout={onLayout} style={{ flex: 1, justifyContent: 'center' }}>
            {width > 0 ? (
              <Scaled box={box} scale={scale}>
                {children}
              </Scaled>
            ) : null}
          </View>
          <AppText variant="caption" style={styles.framingHint}>
            Arrastra la foto para moverla y pellízcala para acercarla
          </AppText>
        </View>
      </PhotoFraming>
      <View style={styles.framingBar}>
        <Button size="lg" kind="secondary" icon="image-filter-center-focus" title="Centrar" onPress={() => frame.set(CENTERED)} style={{ flex: 1 }} />
        <Button size="lg" icon="check" title="Listo" onPress={onClose} style={{ flex: 1 }} />
      </View>
    </View>
  );
}

/**
 * «Foto» (1.6.0): the fingers move and zoom the photo inside the image, in units of the image (it is
 * drawn at `scale`); two taps centre it again. The frame is a shared value, so the photo follows on
 * the UI thread and the capture takes it where it is. The gestures are of everything inside, not
 * only of the image: a finger can start or end outside it.
 */
function PhotoFraming({
  frame,
  photo,
  box,
  scale,
  children,
}: {
  frame: SharedValue<PhotoFrame>;
  photo: { width: number; height: number };
  box: { width: number; height: number };
  scale: number;
  children: ReactNode;
}) {
  const start = useSharedValue<PhotoFrame>(CENTERED);
  const { width: pw, height: ph } = photo;
  const pan = usePanGesture({
    maxPointers: 1,
    minDistance: 4,
    onActivate: () => {
      'worklet';
      start.set(frame.get());
    },
    onUpdate: (e) => {
      'worklet';
      frame.set(dragFrame(start.get(), e.translationX / scale, e.translationY / scale, pw, ph, box.width, box.height));
    },
  });
  const pinch = usePinchGesture({
    onActivate: () => {
      'worklet';
      start.set(frame.get());
    },
    onUpdate: (e) => {
      'worklet';
      frame.set(zoomFrame(start.get(), start.get().zoom * e.scale, pw, ph, box.width, box.height));
    },
  });
  const recentre = useTapGesture({
    numberOfTaps: 2,
    onActivate: () => {
      'worklet';
      frame.set(CENTERED);
    },
  });
  const gestures = useSimultaneousGestures(pinch, pan, recentre);
  // The app has no gesture root of its own (only the photo viewer does): without one, nothing arrives.
  return (
    <GestureHandlerRootView>
      <GestureDetector gesture={gestures}>{children}</GestureDetector>
    </GestureHandlerRootView>
  );
}

/** Shows what is see-through in the sticker preview. */
function Checkerboard({ width, height }: { width: number; height: number }) {
  return (
    <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
      <Defs>
        <Pattern id="check" width={16} height={16} patternUnits="userSpaceOnUse">
          <Rect x={0} y={0} width={16} height={16} fill={colors.cardAlt} />
          <Rect x={0} y={0} width={8} height={8} fill={colors.card} />
          <Rect x={8} y={8} width={8} height={8} fill={colors.card} />
        </Pattern>
      </Defs>
      <Rect x={0} y={0} width={width} height={height} fill="url(#check)" />
    </Svg>
  );
}

const styles = StyleSheet.create({
  thumb: { width: THUMB, height: THUMB, borderRadius: radius.sm, overflow: 'hidden', borderWidth: 2, borderColor: 'transparent' },
  thumbOn: { borderColor: colors.primary },
  thumbImage: { width: '100%', height: '100%' },
  preview: { alignSelf: 'center', borderRadius: radius.md, overflow: 'hidden', backgroundColor: colors.bg },
  framing: { flex: 1, backgroundColor: colors.bg, gap: spacing.md },
  framingArea: { flex: 1, gap: spacing.md },
  framingHint: { textAlign: 'center', paddingHorizontal: spacing.lg },
  framingBar: { flexDirection: 'row', gap: spacing.md, paddingHorizontal: spacing.lg },
  preparing: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    backgroundColor: colors.overlay,
  },
});
