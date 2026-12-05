import SwiftUI
import WidgetKit

/** What the app writes for the widget: a WidgetSnapshot (src/domain/todayWidget.ts). */
struct TodaySnapshot: Decodable {
  struct Item: Decodable {
    let key: String
    let icon: String
    let name: String
    let detail: String?
  }

  struct Colors: Decodable {
    let background: String
    let text: String
    let muted: String
    let accent: String
  }

  /** The items of each weekday, Monday first. */
  let days: [[Item]]
  let doneDate: String
  let done: [String]
  let restText: String
  let moreText: String
  let colors: Colors
}

struct TodayEntry: TimelineEntry {
  let date: Date
  let snapshot: TodaySnapshot?
  /** What it says with nothing to list: the rest day, or why there is no data. */
  let message: String
}

/**
 * The «Hoy» widget of the home screen (1.7.1), as the one of Android (TodayWidget.kt): the routines
 * and the cardio of today, and which are done. The app writes the plan of the whole week
 * (TodayWidgetStore), so the timeline has one entry per day and the widget moves on at midnight
 * without the app running.
 */
struct TodayWidget: Widget {
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: TodayWidgetStore.kind, provider: TodayProvider()) { entry in
      TodayWidgetView(entry: entry)
    }
    .configurationDisplayName("Hoy")
    .description("La rutina y el cardio de hoy")
    .supportedFamilies([.systemSmall, .systemMedium, .systemLarge])
  }
}

struct TodayProvider: TimelineProvider {
  func placeholder(in context: Context) -> TodayEntry {
    TodayEntry(date: Date(), snapshot: nil, message: "")
  }

  func getSnapshot(in context: Context, completion: @escaping (TodayEntry) -> Void) {
    completion(load(Date()))
  }

  func getTimeline(in context: Context, completion: @escaping (Timeline<TodayEntry>) -> Void) {
    let now = Date()
    let first = load(now)
    var entries = [first]
    let calendar = Calendar.current
    let midnight = calendar.startOfDay(for: now)
    for day in 1...6 {
      if let date = calendar.date(byAdding: .day, value: day, to: midnight) {
        entries.append(TodayEntry(date: date, snapshot: first.snapshot, message: first.message))
      }
    }
    completion(Timeline(entries: entries, policy: .atEnd))
  }

  private func load(_ date: Date) -> TodayEntry {
    // Said on the widget itself: on an iPhone signed by SideStore there is nowhere else to look.
    if TodayWidgetStore.container == nil {
      let why = TodayWidgetStore.signedGroup == nil ? "Sin grupo compartido en la firma" : "Sin acceso al grupo compartido"
      return TodayEntry(date: date, snapshot: nil, message: why)
    }
    guard let data = TodayWidgetStore.read(), let snapshot = try? JSONDecoder().decode(TodaySnapshot.self, from: data) else {
      return TodayEntry(date: date, snapshot: nil, message: "Abre Entreno para ver tu día")
    }
    return TodayEntry(date: date, snapshot: snapshot, message: snapshot.restText)
  }
}

/** The icons of the widget's data (WidgetIcon) as SF Symbols, the ones of the Live Activity. */
private let todaySymbols: [String: String] = [
  "dumbbell": "dumbbell.fill",
  "walk": "figure.walk",
  "run": "figure.run",
  "hike": "figure.hiking",
  "bike": "figure.outdoor.cycle",
  "swim": "figure.pool.swim",
  "row": "figure.rower",
  "timer": "timer",
  "check": "checkmark.circle",
  "sprint": "figure.run",
]

/** «#171B22» as a colour; the fallback is the app's dark mode, until the app has written its own. */
private func todayColor(_ hex: String?, _ fallback: UInt32) -> Color {
  var value = fallback
  if let hex = hex, hex.hasPrefix("#"), hex.count == 7, let parsed = UInt32(hex.dropFirst(), radix: 16) {
    value = parsed
  }
  return Color(
    red: Double((value >> 16) & 0xFF) / 255,
    green: Double((value >> 8) & 0xFF) / 255,
    blue: Double(value & 0xFF) / 255
  )
}

private func todayTitle(_ date: Date) -> String {
  let formatter = DateFormatter()
  formatter.locale = Locale(identifier: "es_ES")
  formatter.dateFormat = "EEEE, d 'de' MMMM"
  let text = formatter.string(from: date)
  return text.prefix(1).uppercased() + String(text.dropFirst())
}

private func todayDate(_ date: Date) -> String {
  let formatter = DateFormatter()
  formatter.locale = Locale(identifier: "en_US_POSIX")
  formatter.dateFormat = "yyyy-MM-dd"
  return formatter.string(from: date)
}

struct TodayWidgetView: View {
  @Environment(\.widgetFamily) private var family
  let entry: TodayEntry

  private var text: Color { todayColor(entry.snapshot?.colors.text, 0xF2F4F7) }
  private var muted: Color { todayColor(entry.snapshot?.colors.muted, 0x9AA4B2) }
  private var accent: Color { todayColor(entry.snapshot?.colors.accent, 0x4ADE80) }
  private var background: Color { todayColor(entry.snapshot?.colors.background, 0x171B22) }

  private var items: [TodaySnapshot.Item] {
    guard let days = entry.snapshot?.days else { return [] }
    // Calendar counts from Sunday = 1; the snapshot's days start on Monday.
    let day = (Calendar(identifier: .gregorian).component(.weekday, from: entry.date) + 5) % 7
    return day < days.count ? days[day] : []
  }

  /** What is done is of one date: the entries of the days after forget it. */
  private var done: Set<String> {
    guard let snapshot = entry.snapshot, snapshot.doneDate == todayDate(entry.date) else { return [] }
    return Set(snapshot.done)
  }

  var body: some View {
    VStack(alignment: .leading, spacing: 8) {
      Text(todayTitle(entry.date))
        .font(.system(size: 12, weight: .semibold))
        .foregroundStyle(muted)
        .lineLimit(1)
      if items.isEmpty {
        Text(entry.message)
          .font(.system(size: 14, weight: .medium))
          .foregroundStyle(text)
      } else {
        // As many rows as fit in the size of the widget: the first of these that does.
        ViewThatFits(in: .vertical) {
          rows(12)
          rows(9)
          rows(6)
          rows(4)
          rows(3)
          rows(2)
          rows(1)
        }
      }
    }
    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
    .todayBackground(background)
  }

  /** With more than fit, the last line says how many are left out. */
  private func rows(_ limit: Int) -> some View {
    let all = items
    let shown = all.count > limit ? max(1, limit - 1) : all.count
    let marked = done
    return VStack(alignment: .leading, spacing: 7) {
      ForEach(Array(all.prefix(shown)), id: \.key) { item in
        row(item, done: marked.contains(item.key))
      }
      if shown < all.count {
        Text((entry.snapshot?.moreText ?? "+{n}").replacingOccurrences(of: "{n}", with: String(all.count - shown)))
          .font(.system(size: 12))
          .foregroundStyle(muted)
      }
    }
  }

  private func row(_ item: TodaySnapshot.Item, done: Bool) -> some View {
    HStack(spacing: 6) {
      Image(systemName: todaySymbols[item.icon] ?? "dumbbell.fill")
        .font(.system(size: 13, weight: .semibold))
        .foregroundStyle(done ? muted : text)
        .frame(width: 20)
      Text(item.name)
        .font(.system(size: 14, weight: .medium))
        .foregroundStyle(done ? muted : text)
        .lineLimit(1)
        .layoutPriority(1)
      if let detail = item.detail, !done, family != .systemSmall {
        Text(detail)
          .font(.system(size: 12))
          .foregroundStyle(muted)
          .lineLimit(1)
      }
      Spacer(minLength: 0)
      if done {
        Image(systemName: "checkmark.circle.fill")
          .font(.system(size: 14))
          .foregroundStyle(accent)
      }
    }
  }
}

private extension View {
  /** From iOS 17 the widget's background is its container's, and the margins are the system's. */
  @ViewBuilder
  func todayBackground(_ color: Color) -> some View {
    if #available(iOS 17.0, *) {
      containerBackground(color, for: .widget)
    } else {
      padding(16).background(color)
    }
  }
}
