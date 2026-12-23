import * as Notifications from 'expo-notifications';
import type { Db } from '@/db/db';
import { listCardio } from '@/db/repositories/cardio';
import { listPostponements } from '@/db/repositories/postponements';
import { listRoutines, listSlots } from '@/db/repositories/routines';
import { getSettings } from '@/db/repositories/settings';
import { DAILY_REMINDER_IDS, dailyReminders } from '@/domain/postpone';
import { isoToExpoWeekday } from '@/domain/schedule';
import { DAILY_CHANNEL_ID } from './notifications';
import { refreshTodayWidget } from './todayWidget';

// Calls run one after another: controls save at once, and two overlapping runs could leave a day
// scheduled twice or not at all.
let queue: Promise<void> = Promise.resolve();

/**
 * Idempotent: replaces the reminders of the week (PLAN.md §7.2). Call it on start-up and after any
 * change to routines, slots, weekdays, what is put off, cardio or reminder settings. The same
 * changes are what the «Hoy» widget of the home screen shows (1.7.0), so it is told here too.
 */
export function rescheduleDailyReminders(db: Db): Promise<void> {
  queue = queue
    .catch(() => undefined)
    .then(() => reschedule(db))
    .finally(() => refreshTodayWidget(db));
  return queue;
}

async function reschedule(db: Db): Promise<void> {
  for (const id of DAILY_REMINDER_IDS) await Notifications.cancelScheduledNotificationAsync(id).catch(() => undefined);
  const settings = await getSettings(db);
  if (!settings.dailyReminderEnabled) return;

  const [hour, minute] = settings.dailyReminderTime.split(':').map(Number);
  const routines = [];
  for (const r of await listRoutines(db)) routines.push({ ...r, exerciseCount: (await listSlots(db, r.id)).length });
  const reminders = dailyReminders({
    routines,
    cardio: await listCardio(db),
    postponements: await listPostponements(db),
    hour,
    minute,
    now: new Date(),
  });
  for (const { id, title, body, when } of reminders) {
    await Notifications.scheduleNotificationAsync({
      identifier: id,
      content: { title, body, data: { url: '/' } },
      trigger:
        'date' in when
          ? { type: Notifications.SchedulableTriggerInputTypes.DATE, date: when.date, channelId: DAILY_CHANNEL_ID }
          : {
              type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
              weekday: isoToExpoWeekday(when.weekday),
              hour,
              minute,
              channelId: DAILY_CHANNEL_ID,
            },
    });
  }
}
