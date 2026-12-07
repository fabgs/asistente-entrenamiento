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
 *
 * Since 1.7.2 it has three looks, as the one of the iPhone (targets/live/TodayWidget.swift), chosen by
 * the size the launcher gives it: narrow (the day and what there is), wide (the date on the left, the
 * list on the right) and tall (today and, below, the days that follow).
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

  /** From these dp on, the wide look (narrower, the list beside the date has no room) and the tall one. */
  private const val WIDE = 290
  private const val TALL = 230
  private const val TALL_MIN_WIDTH = 200

  private const val MAX_COMING = 6

  private val SPANISH = Locale("es", "ES")

  private val ICONS = mapOf(
    "dumbbell" to R.drawable.ic_widget_dumbbell,
    "walk" to R.drawable.ic_widget_walk,
    "run" to R.drawable.ic_widget_run,
    "hike" to R.drawable.ic_widget_hike,
    "bike" to R.drawable.ic_widget_bike,
    "swim" to R.drawable.ic_widget_swim,
    "row" to R.drawable.ic_widget_row,
    "ski" to R.drawable.ic_widget_ski,
    "surf" to R.drawable.ic_widget_surf,
    "kayak" to R.drawable.ic_widget_kayak,
    "skate" to R.drawable.ic_widget_skate,
    "stairs" to R.drawable.ic_widget_stairs,
    "climb" to R.drawable.ic_widget_climb,
    "soccer" to R.drawable.ic_widget_soccer,
    "basket" to R.drawable.ic_widget_basket,
    "tennis" to R.drawable.ic_widget_tennis,
    "racket" to R.drawable.ic_widget_racket,
    "box" to R.drawable.ic_widget_box,
    "martial" to R.drawable.ic_widget_martial,
    "dance" to R.drawable.ic_widget_dance,
    "yoga" to R.drawable.ic_widget_yoga,
    "stretch" to R.drawable.ic_widget_stretch,
    "rope" to R.drawable.ic_widget_rope,
    "hiit" to R.drawable.ic_widget_hiit,
    "nordic" to R.drawable.ic_widget_nordic,
    "timer" to R.drawable.ic_widget_timer,
    "check" to R.drawable.ic_widget_check,
    "sprint" to R.drawable.ic_widget_sprint,
  )

  private enum class Look { SMALL, MEDIUM, LARGE }

  private class Colors(val background: Int, val text: Int, val muted: Int, val accent: Int)

  private class Item(val key: String, val icon: String, val name: String, val detail: String)

  /** How today's things are listed: with their detail under the name or in one line, how many, and how many of the days that follow. */
  private class Plan(val detailed: Boolean, val shown: Int, val coming: Int)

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
        manager.updateAppWidget(id, views(context, snapshot, manager.getAppWidgetOptions(id)))
      } catch (e: Exception) {
        // A snapshot of another shape (an older app): the widget keeps what it shows.
      }
    }
  }

  private fun color(colors: JSONObject?, name: String, fallback: String): Int =
    try {
      Color.parseColor(colors?.optString(name, fallback) ?: fallback)
    } catch (e: IllegalArgumentException) {
      Color.parseColor(fallback)
    }

  /** The items of a weekday (Monday = 0), or null when there is no snapshot to read them from. */
  private fun items(snapshot: JSONObject?, day: Int): List<Item>? {
    val array = snapshot?.optJSONArray("days")?.optJSONArray(day) ?: return null
    val list = ArrayList<Item>()
    for (i in 0 until array.length()) {
      val item = array.optJSONObject(i) ?: continue
      list.add(
        Item(
          item.optString("key"),
          item.optString("icon"),
          item.optString("name"),
          if (item.isNull("detail")) "" else item.optString("detail"),
        ),
      )
    }
    return list
  }

  // Calendar counts from Sunday = 1; the snapshot's days start on Monday.
  private fun weekday(date: Calendar): Int = (date.get(Calendar.DAY_OF_WEEK) + 5) % 7

  private fun plus(date: Calendar, days: Int): Calendar = (date.clone() as Calendar).apply { add(Calendar.DAY_OF_YEAR, days) }

  private fun text(date: Calendar, pattern: String): String = SimpleDateFormat(pattern, SPANISH).format(date.time)

  private fun capital(text: String): String = text.replaceFirstChar { it.titlecase(SPANISH) }

  /**
   * What fits, by the heights of the layouts (in dp; the texts grow with the font size of the system):
   * the detailed rows if all of them fit, or else the rows of one line, as many as fit.
   */
  private fun plan(look: Look, count: Int, height: Int, font: Float, canCome: Boolean): Plan {
    val detailedRow = maxOf(30f, 34f * font) + 8
    val row = maxOf(22f, 19f * font) + 6
    val more = 17f * font
    val dayRow = 16f * font + 5
    // The line, «Próximos días» and its paddings.
    val comingHead = 1 + 15 + 14f * font
    val left = when (look) {
      Look.SMALL -> height - 28 - 14f * font - 8
      Look.MEDIUM -> height - 24f
      Look.LARGE -> height - 32 - 14f * font - 40f * font
    }
    fun coming(used: Float): Int {
      if (look != Look.LARGE || !canCome) return 0
      val days = ((left - used - 12 - comingHead) / dayRow).toInt()
      return if (days >= 2) minOf(days, MAX_COMING) else 0
    }
    if (count == 0) return Plan(true, 0, coming(40f * font))
    if (count * detailedRow <= left) return Plan(true, count, coming(count * detailedRow))
    if (count * row <= left) return Plan(false, count, coming(count * row))
    // Not all fit: the last line says how many are left out.
    val shown = ((left - more) / row).toInt().coerceIn(1, count)
    return Plan(false, shown, 0)
  }

  private fun disc(views: RemoteViews, disc: Int, glyph: Int, item: Item, done: Boolean, colors: Colors) {
    views.setInt(disc, "setColorFilter", colors.accent)
    views.setInt(disc, "setImageAlpha", if (done) 255 else 41)
    views.setImageViewResource(glyph, if (done) R.drawable.ic_widget_tick else ICONS[item.icon] ?: R.drawable.ic_widget_dumbbell)
    views.setInt(glyph, "setColorFilter", if (done) colors.background else colors.accent)
  }

  private fun views(context: Context, snapshot: JSONObject?, options: Bundle?): RemoteViews {
    val configuration = context.resources.configuration
    val portrait = configuration.orientation != Configuration.ORIENTATION_LANDSCAPE
    val width = options?.getInt(if (portrait) AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH else AppWidgetManager.OPTION_APPWIDGET_MAX_WIDTH, 0)?.takeIf { it > 0 } ?: 250
    val height = options?.getInt(if (portrait) AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT else AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT, 0)?.takeIf { it > 0 } ?: 110
    val look = if (height >= TALL && width >= TALL_MIN_WIDTH) Look.LARGE else if (width >= WIDE) Look.MEDIUM else Look.SMALL

    val views = RemoteViews(
      context.packageName,
      when (look) {
        Look.SMALL -> R.layout.widget_today_small
        Look.MEDIUM -> R.layout.widget_today_medium
        Look.LARGE -> R.layout.widget_today_large
      },
    )
    val json = snapshot?.optJSONObject("colors")
    val colors = Colors(color(json, "background", BACKGROUND), color(json, "text", TEXT), color(json, "muted", MUTED), color(json, "accent", ACCENT))
    views.setInt(R.id.widget_background, "setColorFilter", colors.background)
    views.setInt(R.id.widget_shine, "setColorFilter", colors.text)

    val now = Calendar.getInstance()
    views.setTextViewText(R.id.widget_label, text(now, if (look == Look.SMALL) "EEEE d" else "EEEE").uppercase(SPANISH))
    views.setTextColor(R.id.widget_label, colors.accent)
    if (look != Look.SMALL) {
      views.setTextViewText(R.id.widget_day, text(now, if (look == Look.MEDIUM) "d" else "d 'de' MMMM"))
      views.setTextColor(R.id.widget_day, colors.text)
      views.setInt(R.id.widget_divider, "setColorFilter", colors.muted)
    }
    if (look == Look.MEDIUM) {
      views.setTextViewText(R.id.widget_month, text(now, "MMMM"))
      views.setTextColor(R.id.widget_month, colors.muted)
    }

    val today = items(snapshot, weekday(now))
    val plan = plan(look, today?.size ?: 0, height, configuration.fontScale, today != null)

    views.removeAllViews(R.id.widget_rows)
    views.setViewVisibility(R.id.widget_more, View.GONE)
    views.setViewVisibility(R.id.widget_next, View.GONE)
    views.setViewVisibility(R.id.widget_empty, View.GONE)
    if (look == Look.SMALL) views.setViewVisibility(R.id.widget_single, View.GONE)

    if (today == null || today.isEmpty()) {
      views.setTextViewText(R.id.widget_empty, if (today == null) context.getString(R.string.today_widget_open) else snapshot?.optString("restText"))
      views.setTextColor(R.id.widget_empty, colors.text)
      views.setViewVisibility(R.id.widget_empty, View.VISIBLE)
      // On a day off, what comes next.
      val next = if (today == null) null else (1..6).firstOrNull { !items(snapshot, weekday(plus(now, it))).isNullOrEmpty() }
      if (next != null) {
        val day = if (next == 1) context.getString(R.string.today_widget_tomorrow) else capital(text(plus(now, next), "EEEE"))
        val names = items(snapshot, weekday(plus(now, next)))?.joinToString(" · ") { it.name }
        views.setTextViewText(R.id.widget_next, "$day: $names")
        views.setTextColor(R.id.widget_next, colors.muted)
        views.setViewVisibility(R.id.widget_next, View.VISIBLE)
      }
    } else {
      val done = HashSet<String>()
      if (snapshot?.optString("doneDate") == SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date())) {
        val keys = snapshot?.optJSONArray("done")
        for (i in 0 until (keys?.length() ?: 0)) done.add(keys!!.optString(i))
      }
      val doneText = context.getString(R.string.today_widget_done)
      // Narrow, one thing and room for it: large, with its name in two lines.
      val single = look == Look.SMALL && today.size == 1 && height >= 28 + 22 + 32 + 8 + 60 * configuration.fontScale
      if (single) {
        val item = today[0]
        val isDone = done.contains(item.key)
        disc(views, R.id.widget_single_disc, R.id.widget_single_icon, item, isDone, colors)
        views.setTextViewText(R.id.widget_single_name, item.name)
        views.setTextColor(R.id.widget_single_name, if (isDone) colors.muted else colors.text)
        views.setTextViewText(R.id.widget_single_detail, if (isDone) doneText else item.detail)
        views.setTextColor(R.id.widget_single_detail, if (isDone) colors.accent else colors.muted)
        views.setViewVisibility(R.id.widget_single_detail, if (isDone || item.detail.isNotEmpty()) View.VISIBLE else View.GONE)
        views.setViewVisibility(R.id.widget_single, View.VISIBLE)
      } else {
        for (item in today.take(plan.shown)) {
          val isDone = done.contains(item.key)
          val row = RemoteViews(context.packageName, if (plan.detailed) R.layout.widget_today_row_detailed else R.layout.widget_today_row)
          disc(row, R.id.widget_row_disc, R.id.widget_row_icon, item, isDone, colors)
          row.setTextViewText(R.id.widget_row_name, item.name)
          row.setTextColor(R.id.widget_row_name, if (isDone) colors.muted else colors.text)
          if (plan.detailed) {
            row.setTextViewText(R.id.widget_row_detail, if (isDone) doneText else item.detail)
            row.setTextColor(R.id.widget_row_detail, if (isDone) colors.accent else colors.muted)
            row.setViewVisibility(R.id.widget_row_detail, if (isDone || item.detail.isNotEmpty()) View.VISIBLE else View.GONE)
          } else {
            row.setTextViewText(R.id.widget_row_detail, item.detail)
            row.setTextColor(R.id.widget_row_detail, colors.muted)
            row.setViewVisibility(R.id.widget_row_detail, if (isDone || item.detail.isEmpty() || look == Look.SMALL) View.GONE else View.VISIBLE)
          }
          views.addView(R.id.widget_rows, row)
        }
        if (plan.shown < today.size) {
          views.setTextViewText(R.id.widget_more, snapshot?.optString("moreText").orEmpty().replace("{n}", (today.size - plan.shown).toString()))
          views.setTextColor(R.id.widget_more, colors.muted)
          views.setViewVisibility(R.id.widget_more, View.VISIBLE)
        }
      }
    }

    if (look == Look.LARGE) {
      views.removeAllViews(R.id.widget_days)
      views.setViewVisibility(R.id.widget_coming, if (plan.coming > 0) View.VISIBLE else View.GONE)
      views.setTextColor(R.id.widget_coming_label, colors.muted)
      for (offset in 1..plan.coming) {
        val date = plus(now, offset)
        val names = items(snapshot, weekday(date)).orEmpty().map { it.name }
        val row = RemoteViews(context.packageName, R.layout.widget_today_day)
        row.setTextViewText(R.id.widget_day_name, capital(text(date, "EEE").replace(".", "")))
        row.setTextColor(R.id.widget_day_name, colors.muted)
        row.setTextViewText(R.id.widget_day_items, if (names.isEmpty()) context.getString(R.string.today_widget_rest_day) else names.joinToString(" · "))
        row.setTextColor(R.id.widget_day_items, if (names.isEmpty()) colors.muted else colors.text)
        views.addView(R.id.widget_days, row)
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
