package expo.modules.resttimer

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.res.Configuration
import android.graphics.Color
import android.os.Bundle
import android.view.View
import android.widget.RemoteViews
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Date
import java.util.Locale

/**
 * The «Hoy» widget of the home screen (1.7.0): the routines and the cardio of today, and which are
 * done. It draws from a snapshot the app writes (`setTodayWidget`, see src/domain/todayWidget.ts):
 * the plan of the whole week, so each day is right without the app running, and what is done with
 * its date, forgotten when the day changes. Android redraws it every half an hour (the provider's
 * `updatePeriodMillis`), which is how it moves on to the next day.
 */
class TodayWidgetProvider : AppWidgetProvider() {
  override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) {
    TodayWidget.draw(context, manager, ids)
  }

  override fun onAppWidgetOptionsChanged(context: Context, manager: AppWidgetManager, id: Int, options: Bundle) {
    TodayWidget.draw(context, manager, intArrayOf(id))
  }
}

object TodayWidget {
  private const val PREFS = "entreno_today_widget"
  private const val SNAPSHOT = "snapshot"

  /** The colours until the app has written its own: its dark mode. */
  private const val BACKGROUND = "#171B22"
  private const val TEXT = "#F2F4F7"
  private const val MUTED = "#9AA4B2"
  private const val ACCENT = "#4ADE80"

  private const val MAX_ROWS = 6

  private val ICONS = mapOf(
    "dumbbell" to R.drawable.ic_widget_dumbbell,
    "walk" to R.drawable.ic_widget_walk,
    "run" to R.drawable.ic_widget_run,
    "hike" to R.drawable.ic_widget_hike,
    "bike" to R.drawable.ic_widget_bike,
    "swim" to R.drawable.ic_widget_swim,
    "row" to R.drawable.ic_widget_row,
    "timer" to R.drawable.ic_widget_timer,
    "check" to R.drawable.ic_widget_check,
    "sprint" to R.drawable.ic_widget_sprint,
  )

  fun save(context: Context, json: String) {
    val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
    if (prefs.getString(SNAPSHOT, null) == json) return
    prefs.edit().putString(SNAPSHOT, json).apply()
    val manager = AppWidgetManager.getInstance(context)
    val ids = manager.getAppWidgetIds(ComponentName(context, TodayWidgetProvider::class.java))
    if (ids.isNotEmpty()) draw(context, manager, ids)
  }

  fun draw(context: Context, manager: AppWidgetManager, ids: IntArray) {
    val snapshot = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(SNAPSHOT, null)?.let {
      try {
        JSONObject(it)
      } catch (e: Exception) {
        null
      }
    }
    for (id in ids) {
      try {
        manager.updateAppWidget(id, views(context, snapshot, rowsThatFit(context, manager.getAppWidgetOptions(id))))
      } catch (e: Exception) {
        // A snapshot of another shape (an older app): the widget keeps what it shows.
      }
    }
  }

  /** How many rows fit under the title in the height the launcher gives the widget. */
  private fun rowsThatFit(context: Context, options: Bundle?): Int {
    val portrait = context.resources.configuration.orientation != Configuration.ORIENTATION_LANDSCAPE
    val key = if (portrait) AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT else AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT
    val height = options?.getInt(key, 0)?.takeIf { it > 0 } ?: 110
    val font = context.resources.configuration.fontScale
    // In dp: 24 of padding and a title of 12 sp; each row, 14 sp of text and 10 of padding.
    val rows = ((height - 24 - 22 * font) / (19 * font + 10)).toInt()
    return rows.coerceIn(1, MAX_ROWS)
  }

  private fun color(colors: JSONObject?, name: String, fallback: String): Int =
    try {
      Color.parseColor(colors?.optString(name, fallback) ?: fallback)
    } catch (e: IllegalArgumentException) {
      Color.parseColor(fallback)
    }

  private fun views(context: Context, snapshot: JSONObject?, maxRows: Int): RemoteViews {
    val views = RemoteViews(context.packageName, R.layout.widget_today)
    val colors = snapshot?.optJSONObject("colors")
    val text = color(colors, "text", TEXT)
    val muted = color(colors, "muted", MUTED)
    val accent = color(colors, "accent", ACCENT)
    views.setInt(R.id.widget_background, "setColorFilter", color(colors, "background", BACKGROUND))

    val now = Date()
    val spanish = Locale("es", "ES")
    val title = SimpleDateFormat("EEEE, d 'de' MMMM", spanish).format(now)
    views.setTextViewText(R.id.widget_title, title.replaceFirstChar { it.titlecase(spanish) })
    views.setTextColor(R.id.widget_title, muted)

    views.removeAllViews(R.id.widget_rows)
    views.setViewVisibility(R.id.widget_more, View.GONE)
    views.setTextColor(R.id.widget_empty, text)
    views.setTextColor(R.id.widget_more, muted)

    // Calendar counts from Sunday = 1; the snapshot's days start on Monday.
    val day = (Calendar.getInstance().get(Calendar.DAY_OF_WEEK) + 5) % 7
    val items = snapshot?.optJSONArray("days")?.optJSONArray(day)
    if (snapshot == null || items == null) {
      views.setTextViewText(R.id.widget_empty, context.getString(R.string.today_widget_open))
      views.setViewVisibility(R.id.widget_empty, View.VISIBLE)
    } else if (items.length() == 0) {
      views.setTextViewText(R.id.widget_empty, snapshot.optString("restText"))
      views.setViewVisibility(R.id.widget_empty, View.VISIBLE)
    } else {
      views.setViewVisibility(R.id.widget_empty, View.GONE)
      val done = HashSet<String>()
      if (snapshot.optString("doneDate") == SimpleDateFormat("yyyy-MM-dd", Locale.US).format(now)) {
        val keys = snapshot.optJSONArray("done")
        for (i in 0 until (keys?.length() ?: 0)) done.add(keys!!.optString(i))
      }
      // With more than fit, the last line says how many are left out.
      val shown = if (items.length() > maxRows) maxOf(1, maxRows - 1) else items.length()
      for (i in 0 until shown) {
        val item = items.optJSONObject(i) ?: continue
        val isDone = done.contains(item.optString("key"))
        val row = RemoteViews(context.packageName, R.layout.widget_today_row)
        row.setImageViewResource(R.id.widget_row_icon, ICONS[item.optString("icon")] ?: R.drawable.ic_widget_dumbbell)
        row.setInt(R.id.widget_row_icon, "setColorFilter", if (isDone) muted else text)
        row.setTextViewText(R.id.widget_row_name, item.optString("name"))
        row.setTextColor(R.id.widget_row_name, if (isDone) muted else text)
        val detail = if (item.isNull("detail")) "" else item.optString("detail")
        row.setTextViewText(R.id.widget_row_detail, detail)
        row.setTextColor(R.id.widget_row_detail, muted)
        row.setViewVisibility(R.id.widget_row_detail, if (detail.isEmpty() || isDone) View.GONE else View.VISIBLE)
        row.setInt(R.id.widget_row_done, "setColorFilter", accent)
        row.setViewVisibility(R.id.widget_row_done, if (isDone) View.VISIBLE else View.GONE)
        views.addView(R.id.widget_rows, row)
      }
      if (shown < items.length()) {
        views.setTextViewText(R.id.widget_more, snapshot.optString("moreText").replace("{n}", (items.length() - shown).toString()))
        views.setViewVisibility(R.id.widget_more, View.VISIBLE)
      }
    }

    context.packageManager.getLaunchIntentForPackage(context.packageName)?.let { launch ->
      launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_RESET_TASK_IF_NEEDED)
      val open = PendingIntent.getActivity(context, 0, launch, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
      views.setOnClickPendingIntent(R.id.widget_root, open)
    }
    return views
  }
}
