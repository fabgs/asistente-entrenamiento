import { requireOptionalNativeModule } from 'expo';
import type { LiveCardio } from '@/domain/liveActivity';

/**
 * Every function is optional: the iOS module (1.5.5) only has `pbkdf2Sha256`, and an APK older than
 * the JS lacks the newer ones.
 */
interface RestTimerNative {
  start?: (endsAt: number, title: string, body: string, overlay: boolean) => void;
  stop?: () => void;
  canDrawOverlays?: () => boolean;
  /** Missing in native builds older than 1.3.0 (the JS can be newer during development). */
  isIgnoringBatteryOptimizations?: () => boolean;
  /** Missing in native builds older than 1.3.4. */
  startOngoing?: (startedAt: number, title: string, body: string) => void;
  stopOngoing?: () => void;
  setShowWhenLocked?: (on: boolean) => void;
  /** Missing in native builds older than the native sprint beep (1.3.4). */
  scheduleSprintBeep?: (goAt: number) => void;
  cancelSprintBeep?: () => void;
  /** Missing in native builds older than the encrypted copies (1.3.4). */
  pbkdf2Sha256?: (password: string, salt: string, iterations: number) => Promise<string>;
  /** Missing in native builds older than 1.5.0. */
  startSprintRunning?: (startAt: number, title: string, body: string, minMs: number) => void;
  stopSprintRunning?: () => void;
  takeSprintStop?: () => SprintButtonStop | null;
  addListener?: (event: 'onSprintStop', listener: (stop: SprintButtonStop) => void) => { remove(): void };
  /** Missing in native builds older than 1.5.2. */
  startSprintGnss?: () => boolean;
  stopSprintGnss?: () => void;
  takeSprintGnss?: () => number[][] | null;
  /** iOS only (1.5.7): the Live Activity of a walk, and ending whatever Live Activity there is. */
  showCardioActivity?: (walk: LiveCardio) => void;
  endLiveActivities?: () => void;
  /** What the «Hoy» widget of the home screen draws (Android, 1.7.0; iPhone, 1.7.1). */
  setTodayWidget?: (snapshot: string) => void;
}

/** A sprint stopped without the screen: with a volume button or the notification's «Parar». */
export interface SprintButtonStop {
  /** When it was pressed, epoch ms. */
  at: number;
  source: 'volume' | 'notification';
}

// Absent in Jest; on iOS only the key of the encrypted copies (1.5.5).
const native = requireOptionalNativeModule<RestTimerNative>('RestTimer');

/** Lock-screen countdown (and floating bubble when the app is in the background) until `endsAt`. */
export function startRestCountdown(endsAt: number, title: string, body: string, overlay: boolean): void {
  native?.start?.(endsAt, title, body, overlay);
}

/** Ends the countdown; the activity in progress, if any, shows again. */
export function stopRestCountdown(): void {
  native?.stop?.();
}

/**
 * A fixed notification for an activity in progress (a workout), with the time since `startedAt`
 * counting up: tapping it goes back to the app. A countdown shows on top of it while it runs.
 * Calling it again updates the texts.
 */
export function startOngoing(startedAt: number, title: string, body: string): void {
  native?.startOngoing?.(startedAt, title, body);
}

export function stopOngoing(): void {
  native?.stopOngoing?.();
}

/** Lets the app's screen show over the lock screen (the sprints screen, while it is focused). */
export function setShowWhenLocked(on: boolean): void {
  native?.setShowWhenLocked?.(on);
}

/**
 * The sprint start beep at `goAt` (epoch ms), played by the app itself: on Android an alarm wakes it
 * 2 s before, even with the screen locked or the app killed; on iOS (1.8.8) an audio engine runs
 * until it sounds, so the app must still be alive. Idempotent for the same start.
 */
export function scheduleSprintBeep(goAt: number): void {
  native?.scheduleSprintBeep?.(goAt);
}

export function cancelSprintBeep(): void {
  native?.cancelSprintBeep?.();
}

/**
 * The sprint starting at `startAt` (now, or when the countdown to its beep ends): a notification with
 * the time running and «Parar», and the volume buttons stop it while the app is in front. A press
 * before `minMs` from the start is ignored. Calling it again replaces it.
 */
export function startSprintRunning(startAt: number, title: string, body: string, minMs: number): void {
  native?.startSprintRunning?.(startAt, title, body, minMs);
}

export function stopSprintRunning(): void {
  native?.stopSprintRunning?.();
}

/** The stop pressed and not yet applied, if any; each one is returned once. */
export function takeSprintStop(): SprintButtonStop | null {
  return native?.takeSprintStop?.() ?? null;
}

/** Called when a button stops a sprint while the JavaScript is alive (the stop is also kept for `takeSprintStop`). */
export function onSprintButtonStop(listener: () => void): () => void {
  const sub = native?.addListener?.('onSprintStop', listener);
  return () => sub?.remove();
}

/** A fix straight from the GPS chip (1.5.2); see `SprintGnss.kt`. */
export interface GnssFix {
  /** The instant of the fix on the clock of the taps, epoch ms. */
  t: number;
  lat: number;
  lon: number;
  accuracy: number | null;
  /** Doppler speed, m/s. */
  speed: number | null;
  /** How far to trust that speed, m/s (68 %). */
  speedAccuracy: number | null;
  /** How far the fix's own (GPS) time runs behind the clock of the taps, ms. */
  clockLagMs: number;
}

/**
 * Listens to the GPS chip itself for the sprints (the fused location of expo-location smooths them
 * away). False when it cannot: no native module, no precise location permission or no GPS.
 */
export function startSprintGnss(): boolean {
  return native?.startSprintGnss?.() ?? false;
}

export function stopSprintGnss(): void {
  native?.stopSprintGnss?.();
}

/** The fixes kept since the last call, oldest first; null when it is not listening (a new process: start it again). */
export function takeSprintGnss(): GnssFix[] | null {
  const rows = native?.takeSprintGnss?.();
  if (!rows) return null;
  const known = (v: number) => (v < 0 ? null : v);
  return rows.map(([t, lat, lon, accuracy, speed, speedAccuracy, clockLagMs]) => ({
    t: Math.round(t),
    lat,
    lon,
    accuracy: known(accuracy),
    speed: known(speed),
    speedAccuracy: known(speedAccuracy),
    clockLagMs: Math.round(clockLagMs),
  }));
}

/**
 * PBKDF2-HMAC-SHA256 with a 32-byte result, native and off the JS thread (the key of the encrypted
 * copies, PLAN.md §9). Password and salt as base64 bytes; the key in base64, or null without it.
 */
export async function pbkdf2Sha256(password: string, salt: string, iterations: number): Promise<string | null> {
  return native?.pbkdf2Sha256 ? native.pbkdf2Sha256(password, salt, iterations) : null;
}

/**
 * iOS (1.5.7): a walk being recorded on the lock screen and in the Dynamic Island, its time counted
 * by iOS from `activeStart`. Calling it again updates it. Nothing on Android, which has the
 * notification of the GPS service.
 */
export function showCardioActivity(walk: LiveCardio): void {
  native?.showCardioActivity?.(walk);
}

/** iOS (1.5.7): ends the Live Activity, whatever it shows. */
export function endLiveActivities(): void {
  native?.endLiveActivities?.();
}

/** Whether this build has a «Hoy» widget to write for. */
export function hasTodayWidget(): boolean {
  return !!native?.setTodayWidget;
}

/**
 * The data of the «Hoy» widget of the home screen (Android, 1.7.0; iPhone, 1.7.1), as JSON (a
 * WidgetSnapshot, see src/domain/todayWidget.ts); the widget is drawn again if it changed. False
 * where there is no widget.
 */
export function setTodayWidget(snapshot: string): boolean {
  if (!native?.setTodayWidget) return false;
  native.setTodayWidget(snapshot);
  return true;
}

export function canDrawOverlays(): boolean {
  return native?.canDrawOverlays?.() ?? false;
}

/**
 * Whether Android leaves the app out of battery optimization, so alarms are not delayed. Null when
 * it cannot be known: no native module, or one built before this function existed.
 */
export function isIgnoringBatteryOptimizations(): boolean | null {
  if (typeof native?.isIgnoringBatteryOptimizations !== 'function') return null;
  try {
    return native.isIgnoringBatteryOptimizations();
  } catch {
    return null;
  }
}
