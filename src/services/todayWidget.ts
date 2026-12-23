import type { Db } from '@/db/db';
import { cardioLogOn, listCardio } from '@/db/repositories/cardio';
import { listPostponements } from '@/db/repositories/postponements';
import { listRoutines, listSlots } from '@/db/repositories/routines';
import { finishedSessionsOn } from '@/db/repositories/sessions';
import { localDateString } from '@/domain/schedule';
import { widgetSnapshot } from '@/domain/todayWidget';
import { colors } from '@/theme';
import { hasTodayWidget, setTodayWidget } from '../../modules/rest-timer';

/**
 * Tells the «Hoy» widget of the home screen (Android, 1.7.0; iPhone, 1.7.1) what there is: the plan
 * of the week and what is done today. Called when the plan changes (with the daily reminders) and
 * every time Hoy loads; the widget is only drawn again when something changed. Never fails: a widget
 * is not worth an error in the app.
 */
export async function refreshTodayWidget(db: Db, now = new Date()): Promise<void> {
  if (!hasTodayWidget()) return;
  try {
    const date = localDateString(now);
    const routines = await listRoutines(db);
    const counted = [];
    for (const r of routines) counted.push({ id: r.id, name: r.name, weekdays: r.weekdays, exerciseCount: (await listSlots(db, r.id)).length });
    const snapshot = widgetSnapshot({
      routines: counted,
      cardio: await listCardio(db),
      postponements: await listPostponements(db),
      date,
      doneRoutineIds: (await finishedSessionsOn(db, date)).flatMap((s) => (s.routineId === null ? [] : [s.routineId])),
      doneCardioIds: [...(await cardioLogOn(db, date)).keys()],
      colors: { background: colors.card, text: colors.text, muted: colors.muted, accent: colors.primary },
    });
    setTodayWidget(JSON.stringify(snapshot));
  } catch (e) {
    console.warn('Could not update the Hoy widget', e);
  }
}
