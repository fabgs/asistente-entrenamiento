import * as Notifications from 'expo-notifications';
import { router, Stack, ThemeProvider, type Href } from 'expo-router';
import { SQLiteProvider, type SQLiteDatabase } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { SystemModeFollower } from '@/components/Appearance';
import { CopySync, offerNewerCopy } from '@/components/CopySync';
import { DatePickerHost } from '@/components/DatePicker';
import { BusyHost, DialogHost, showSnackbar, SnackbarHost } from '@/components/Dialog';
import { migrate } from '@/db/migrations';
import { setBackupLink } from '@/db/repositories/backupLink';
import { importSeed } from '@/db/seed';
import { SEED } from '@/db/seedData';
import { useDb } from '@/hooks/data';
import { maybeAutoBackup, resetIfNewInstallInDevMode } from '@/services/backup';
import { restoreCardioInProgress } from '@/services/cardioSession';
import { clearStaleLiveActivity } from '@/services/liveCardio';
import { rescheduleDailyReminders } from '@/services/dailyReminder';
// Defines the background GPS task as soon as the bundle loads (PLAN.md §6.8).
import '@/services/gpsTracker';
import {
  configureNotificationHandler,
  ensureChannels,
  getPermissionState,
  requestNotificationPermission,
} from '@/services/notifications';
import { recoverPendingPhotos } from '@/services/photos';
import { DATABASE, keyPragma, prepareDatabase } from '@/services/secureDatabase';
import { consumeThemeReturn } from '@/services/themePreference';
import { restoreWorkoutInProgress } from '@/services/workoutInProgress';
import { colors, headerOptions, isDark, navigationTheme, solidHeader } from '@/theme';

configureNotificationHandler();
// The system's own colour scheme follows the theme from src/theme.ts; this is the window behind the screens.
void SystemUI.setBackgroundColorAsync(colors.bg);

async function initDatabase(db: SQLiteDatabase, key: string | null) {
  // SQLCipher: the key must be the first statement on the connection.
  if (key) await db.execAsync(keyPragma(key));
  await migrate(db);
  await resetIfNewInstallInDevMode(db);
  // A phone that starts empty: its data comes from no copy in GitHub, so it will not replace one (PLAN.md §9).
  if (await importSeed(db, SEED, new Date())) await setBackupLink(db, null);
}

// navigate, not push: going back to a screen already open must not stack a second copy of it.
function openFromNotification(response: Notifications.NotificationResponse | null) {
  const url = response?.notification.request.content.data?.url;
  if (typeof url === 'string') router.navigate(url as Href);
}

/** Channels, permissions, reminders and notification deep links. */
function Bootstrap() {
  const db = useDb();

  useEffect(() => {
    (async () => {
      await ensureChannels();
      // The app restarted for its theme: back to Ajustes, where it was chosen, or to the tab it was on.
      const back = consumeThemeReturn();
      if (back) router.navigate(back as Href);
      if (!(await getPermissionState()).notifications) await requestNotificationPermission();
      await rescheduleDailyReminders(db);
      await restoreWorkoutInProgress(db);
      await restoreCardioInProgress(db);
      // iOS: a Live Activity left from a workout or a walk that is no longer in progress (1.5.7).
      await clearStaleLiveActivity(db);
      // Android may have closed the app while the camera or the gallery was open.
      const recovered = await recoverPendingPhotos(db);
      if (recovered) {
        const { kind, id } = recovered.owner;
        router.navigate(kind === 'cardio' ? `/cardio-sesion/${id}` : `/workout/resumen/${id}`);
        showSnackbar(recovered.added === 1 ? 'Foto añadida' : `${recovered.added} fotos añadidas`);
      }
      await maybeAutoBackup(db);
      // Another phone may have uploaded a newer copy meanwhile (1.5.6).
      await offerNewerCopy(db);
    })().catch((e) => console.warn('Start-up tasks failed', e));
  }, [db]);

  useEffect(() => {
    Notifications.getLastNotificationResponseAsync().then((response) => {
      openFromNotification(response);
      Notifications.clearLastNotificationResponseAsync();
    });
    const sub = Notifications.addNotificationResponseReceivedListener(openFromNotification);
    return () => sub.remove();
  }, []);

  return null;
}

export default function RootLayout() {
  // The key of the encrypted database (null while it is still plain), before opening it.
  const [key, setKey] = useState<string | null>();
  useEffect(() => {
    prepareDatabase().then(setKey, (e) => {
      console.warn('Could not prepare the database', e);
      setKey(null);
    });
  }, []);
  if (key === undefined) return <View style={{ flex: 1, backgroundColor: colors.bg }} />;

  return (
    <ThemeProvider value={navigationTheme}>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <SQLiteProvider databaseName={DATABASE} onInit={(db) => initDatabase(db, key)}>
        <Bootstrap />
        <CopySync />
        <SystemModeFollower />
        <Stack
          // iOS (1.5.6): only the arrow on the back button, as in iOS 26, never the name of the
          // screen before (the tabs had none and showed «(tabs)»). `solidHeader` (1.6.1): the screens
          // that are not a scroll (the walk, maps, the photo viewer), whose top a see-through header would hide.
          screenOptions={{ ...headerOptions, contentStyle: { backgroundColor: colors.bg }, headerBackButtonDisplayMode: 'minimal' }}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="workout/[sessionId]" options={{ title: 'Entrenando' }} />
          {/* Without a title (1.6.3): these three show their name in the content, and a title here
              showed for a moment, until the screen had loaded and took it away. */}
          <Stack.Screen name="workout/resumen/[sessionId]" options={{ title: '' }} />
          <Stack.Screen name="cardio-sesion/[id]" options={{ ...solidHeader, title: '' }} />
          <Stack.Screen name="ruta/[id]" options={{ ...solidHeader, title: 'Mapa' }} />
          <Stack.Screen name="mis-rutas" options={{ title: 'Mis rutas' }} />
          <Stack.Screen name="mis-rutas/[id]" options={{ title: '' }} />
          {/* Full screen from the first frame: the map draws its own back button. */}
          <Stack.Screen name="mis-rutas/mapa/[id]" options={{ headerShown: false, title: 'Mapa' }} />
          <Stack.Screen name="mapa-calor" options={{ ...solidHeader, title: 'Mapa de calor' }} />
          <Stack.Screen name="recta/[id]" options={{ ...solidHeader, title: 'Recta' }} />
          <Stack.Screen name="compartir/[tipo]/[id]" options={{ title: 'Compartir' }} />
          <Stack.Screen name="foto/[id]" options={{ ...solidHeader, title: 'Foto' }} />
          <Stack.Screen name="slot/[id]" options={{ title: 'Ejercicio de la rutina' }} />
          <Stack.Screen name="rutina/[id]" options={{ title: 'Editar rutina' }} />
          {/* `solidHeader` (1.8.7): these five keep their search field fixed above the list. */}
          <Stack.Screen name="ejercicios" options={{ ...solidHeader, title: 'Ejercicios' }} />
          <Stack.Screen name="ejercicio-suelto" options={{ ...solidHeader, title: 'Ejercicio suelto' }} />
          <Stack.Screen name="ejercicio/[id]" options={{ title: 'Ejercicio' }} />
          <Stack.Screen name="cardio" options={{ title: 'Cardio semanal' }} />
          <Stack.Screen name="cardio/actividad/[id]" options={{ title: 'Actividad' }} />
          <Stack.Screen name="cardio/catalogo" options={{ ...solidHeader, title: 'Añadir actividad' }} />
          {/* `solidHeader` (1.8.8): the list of Progreso keeps its search field fixed too. */}
          <Stack.Screen name="progreso/index" options={{ ...solidHeader, title: 'Progreso' }} />
          <Stack.Screen name="progreso/[id]" options={{ title: 'Progreso' }} />
          <Stack.Screen name="alimentos" options={{ ...solidHeader, title: 'Alimentos' }} />
          <Stack.Screen name="alimento/[id]" options={{ title: 'Alimento' }} />
          <Stack.Screen name="comido" options={{ title: 'Lo comido' }} />
          {/* Its title is its date: the screen sets it from the first frame. */}
          <Stack.Screen name="comido/[fecha]" options={{ title: '' }} />
          <Stack.Screen name="compra" options={{ ...solidHeader, title: 'Lista de la compra' }} />
          <Stack.Screen name="compra/preparar" options={{ title: 'Preparar la compra' }} />
          <Stack.Screen name="pesos" options={{ title: 'Pesajes' }} />
          <Stack.Screen name="musculos" options={{ title: 'Músculos' }} />
          <Stack.Screen name="records" options={{ title: 'Récords' }} />
          {/* Its title is its year: the screen sets it from the first frame. */}
          <Stack.Screen name="records/[year]" options={{ title: '' }} />
          <Stack.Screen name="objetivos" options={{ title: 'Objetivos del día' }} />
          <Stack.Screen name="ajustes" options={{ title: 'Ajustes' }} />
          <Stack.Screen name="cifrado" options={{ title: 'Cifrar las copias' }} />
          <Stack.Screen name="dev/componentes" options={{ title: 'Componentes' }} />
        </Stack>
        <SnackbarHost />
        <BusyHost />
        <DialogHost />
        <DatePickerHost />
      </SQLiteProvider>
    </ThemeProvider>
  );
}
