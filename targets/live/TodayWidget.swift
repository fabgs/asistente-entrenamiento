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
  // The sports of the cardio catalog (1.8.6), as in SPORT_SYMBOL of src/domain/liveActivity.ts.
  "ski": "figure.skiing.downhill",
  "surf": "figure.surfing",
  "kayak": "oar.2.crossed",
  "skate": "figure.skating",
  "stairs": "figure.stair.stepper",
  "climb": "figure.climbing",
  "soccer": "figure.soccer",
  "basket": "figure.basketball",
  "tennis": "figure.tennis",
  "racket": "figure.racquetball",
  "box": "figure.boxing",
  "martial": "figure.martial.arts",
  "dance": "figure.dance",
  "yoga": "figure.yoga",
  "stretch": "figure.flexibility",
  "rope": "figure.jumprope",
  "hiit": "figure.highintensity.intervaltraining",
  "nordic": "figure.hiking",
]

/**
 * The symbol of an icon of the data. One the app knows and this widget does not (an older widget
 * with a newer app) is the tick of what is only marked; and so is a symbol this iOS does not have,
 * which would draw nothing.
 */
private func todaySymbol(_ icon: String) -> String {
  let name = todaySymbols[icon] ?? "checkmark.circle"
  #if canImport(UIKit)
  return UIImage(systemName: name) == nil ? "checkmark.circle" : name
  #else
  return name
  #endif
}

/** «#171B22» as its three parts; the fallback is the app's dark mode, until the app has written its own. */
private func todayRGB(_ hex: String?, _ fallback: UInt32) -> (Double, Double, Double) {
  var value = fallback
  if let hex = hex, hex.hasPrefix("#"), hex.count == 7, let parsed = UInt32(hex.dropFirst(), radix: 16) {
    value = parsed
  }
  return (Double((value >> 16) & 0xFF) / 255, Double((value >> 8) & 0xFF) / 255, Double(value & 0xFF) / 255)
}

/** The colours of the app's theme, as it wrote them. */
struct TodayPalette {
  let text: Color
  let muted: Color
  let accent: Color
  let background: Color
  /** The background a little towards the text colour, for the top of its gradient. */
  let lift: Color

  init(_ colors: TodaySnapshot.Colors?) {
    let t = todayRGB(colors?.text, 0xF2F4F7)
    let m = todayRGB(colors?.muted, 0x9AA4B2)
    let a = todayRGB(colors?.accent, 0x4ADE80)
    let b = todayRGB(colors?.background, 0x171B22)
    let k = 0.07
    text = Color(red: t.0, green: t.1, blue: t.2)
    muted = Color(red: m.0, green: m.1, blue: m.2)
    accent = Color(red: a.0, green: a.1, blue: a.2)
    background = Color(red: b.0, green: b.1, blue: b.2)
    lift = Color(red: b.0 + (t.0 - b.0) * k, green: b.1 + (t.1 - b.1) * k, blue: b.2 + (t.2 - b.2) * k)
  }
}

/** The card: the theme's, a touch lighter at the top. */
struct TodayBackground: View {
  let palette: TodayPalette

  var body: some View {
    LinearGradient(colors: [palette.lift, palette.background], startPoint: .top, endPoint: .bottom)
  }
}

private func todayText(_ date: Date, _ format: String) -> String {
  let formatter = DateFormatter()
  formatter.locale = Locale(identifier: "es_ES")
  formatter.dateFormat = format
  return formatter.string(from: date)
}

private func todayDate(_ date: Date) -> String {
  let formatter = DateFormatter()
  formatter.locale = Locale(identifier: "en_US_POSIX")
  formatter.dateFormat = "yyyy-MM-dd"
  return formatter.string(from: date)
}

private func todayCapital(_ text: String) -> String {
  text.prefix(1).uppercased() + String(text.dropFirst())
}

struct TodayWidgetView: View {
  @Environment(\.widgetFamily) private var family
  @Environment(\.widgetRenderingMode) private var rendering
  let entry: TodayEntry

  var body: some View {
    let palette = TodayPalette(entry.snapshot?.colors)
    // A tinted or clear home screen: iOS draws the shapes in one colour.
    let flat = rendering != .fullColor
    if #available(iOS 17.0, *) {
      // The widget's background is its container's, and the margins are the system's.
      TodayWidgetContent(entry: entry, family: family, palette: palette, flat: flat)
        .containerBackground(for: .widget) { TodayBackground(palette: palette) }
    } else {
      TodayWidgetContent(entry: entry, family: family, palette: palette, flat: flat)
        .padding(16)
        .background(TodayBackground(palette: palette))
    }
  }
}

/**
 * What the widget draws (1.7.2), by size. Small: the day and what there is, one thing large or a short
 * list. Medium: the date on the left and the list on the right. Large: today and, below, the days
 * that follow. Each size tries its layouts from the fullest to the barest and draws the first that
 * fits (`ViewThatFits`). Apart from the widget so that scripts/render_widget.swift can draw it.
 */
struct TodayWidgetContent: View {
  let entry: TodayEntry
  let family: WidgetFamily
  let palette: TodayPalette
  /** Drawn by its shapes only, in one colour (a tinted or clear home screen): see `icon`. */
  var flat = false

  private func plan(on date: Date) -> [TodaySnapshot.Item] {
    guard let days = entry.snapshot?.days else { return [] }
    // Calendar counts from Sunday = 1; the snapshot's days start on Monday.
    let day = (Calendar(identifier: .gregorian).component(.weekday, from: date) + 5) % 7
    return day < days.count ? days[day] : []
  }

  private var items: [TodaySnapshot.Item] { plan(on: entry.date) }

  /** What is done is of one date: the entries of the days after forget it. */
  private var done: Set<String> {
    guard let snapshot = entry.snapshot, snapshot.doneDate == todayDate(entry.date) else { return [] }
    return Set(snapshot.done)
  }

  private func day(_ offset: Int) -> Date {
    Calendar.current.date(byAdding: .day, value: offset, to: entry.date) ?? entry.date
  }

  var body: some View {
    Group {
      switch family {
      case .systemSmall:
        small
      case .systemLarge:
        large
      default:
        medium
      }
    }
    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
  }

  // MARK: Small

  @ViewBuilder
  private var small: some View {
    if items.count == 1, let item = items.first {
      ViewThatFits(in: .vertical) {
        smallLayout { single(item) }
        smallLayout { list(detailed: false, limit: nil) }
      }
    } else {
      ViewThatFits(in: .vertical) {
        smallLayout { list(detailed: true, limit: nil) }
        smallLayout { list(detailed: false, limit: nil) }
        smallLayout { list(detailed: false, limit: 3) }
        smallLayout { list(detailed: false, limit: 2) }
      }
    }
  }

  private func smallLayout<Content: View>(@ViewBuilder _ content: () -> Content) -> some View {
    VStack(alignment: .leading, spacing: 0) {
      label(todayText(entry.date, "EEEE d"))
      Spacer(minLength: 10)
      content()
    }
  }

  /** One thing only: its icon, its name in up to two lines and its detail. */
  private func single(_ item: TodaySnapshot.Item) -> some View {
    let isDone = done.contains(item.key)
    return VStack(alignment: .leading, spacing: 3) {
      icon(item, done: isDone, size: 32)
        .padding(.bottom, 5)
      Text(item.name)
        .font(.system(size: 16, weight: .semibold))
        .foregroundStyle(isDone ? palette.muted : palette.text)
        .lineLimit(2)
        .fixedSize(horizontal: false, vertical: true)
      if isDone {
        Text("Hecho")
          .font(.system(size: 12, weight: .semibold))
          .foregroundStyle(palette.accent)
      } else if let detail = item.detail {
        Text(detail)
          .font(.system(size: 12))
          .foregroundStyle(palette.muted)
          .lineLimit(1)
      }
    }
  }

  // MARK: Medium

  private var medium: some View {
    HStack(alignment: .center, spacing: 14) {
      VStack(alignment: .leading, spacing: 0) {
        label(todayText(entry.date, "EEEE"))
        Text(todayText(entry.date, "d"))
          .font(.system(size: 44, weight: .bold, design: .rounded))
          .foregroundStyle(palette.text)
          .lineLimit(1)
        Text(todayText(entry.date, "MMMM"))
          .font(.system(size: 12))
          .foregroundStyle(palette.muted)
          .lineLimit(1)
      }
      .frame(width: 84, alignment: .leading)
      Rectangle()
        .fill(palette.muted.opacity(0.22))
        .frame(width: 1)
      ViewThatFits(in: .vertical) {
        list(detailed: true, limit: nil)
        list(detailed: false, limit: nil)
        list(detailed: false, limit: 4)
        list(detailed: false, limit: 3)
        list(detailed: false, limit: 2)
      }
      .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
    }
  }

  // MARK: Large

  private var large: some View {
    ViewThatFits(in: .vertical) {
      largeLayout(detailed: true, limit: nil, next: 6)
      largeLayout(detailed: true, limit: nil, next: 5)
      largeLayout(detailed: true, limit: nil, next: 4)
      largeLayout(detailed: true, limit: nil, next: 3)
      largeLayout(detailed: false, limit: nil, next: 5)
      largeLayout(detailed: false, limit: nil, next: 4)
      largeLayout(detailed: false, limit: nil, next: 3)
      largeLayout(detailed: false, limit: nil, next: 0)
      largeLayout(detailed: false, limit: 8, next: 0)
    }
  }

  private func largeLayout(detailed: Bool, limit: Int?, next: Int) -> some View {
    VStack(alignment: .leading, spacing: 0) {
      label(todayText(entry.date, "EEEE"))
      Text(todayText(entry.date, "d 'de' MMMM"))
        .font(.system(size: 24, weight: .bold, design: .rounded))
        .foregroundStyle(palette.text)
        .lineLimit(1)
        .padding(.bottom, 14)
      list(detailed: detailed, limit: limit)
      if next > 0, entry.snapshot != nil {
        Spacer(minLength: 14)
        Rectangle()
          .fill(palette.muted.opacity(0.22))
          .frame(height: 1)
          .padding(.bottom, 12)
        label("Próximos días", colour: palette.muted)
          .padding(.bottom, 8)
        VStack(alignment: .leading, spacing: 7) {
          ForEach(1...next, id: \.self) { offset in
            comingDay(day(offset))
          }
        }
      }
    }
  }

  /** «Lun  Torso A · Caminar», or «Descanso». */
  private func comingDay(_ date: Date) -> some View {
    let names = plan(on: date).map { $0.name }
    return HStack(alignment: .firstTextBaseline, spacing: 8) {
      Text(todayCapital(todayText(date, "EEE").replacingOccurrences(of: ".", with: "")))
        .font(.system(size: 12, weight: .semibold))
        .foregroundStyle(palette.muted)
        .frame(width: 30, alignment: .leading)
      Text(names.isEmpty ? "Descanso" : names.joined(separator: " · "))
        .font(.system(size: 13))
        .foregroundStyle(names.isEmpty ? palette.muted : palette.text)
        .lineLimit(1)
      Spacer(minLength: 0)
    }
  }

  // MARK: Pieces

  /** «SÁBADO 5»: small capitals, in the accent colour unless another is given. */
  private func label(_ text: String, colour: Color? = nil) -> some View {
    Text(text.uppercased())
      .font(.system(size: 11, weight: .bold))
      .tracking(0.6)
      .foregroundStyle(colour ?? palette.accent)
      .lineLimit(1)
      .widgetAccentable()
  }

  /**
   * The icon on a disc of the accent colour; done, the disc is full and the icon a tick. On a tinted
   * or clear home screen iOS keeps only the opacity of each thing and paints it in one colour: the
   * tick on its full disc came out as a blank disc (the user's screenshots, 2026-12-09). There the
   * disc is always the faint one, with the tick or the icon on it.
   */
  private func icon(_ item: TodaySnapshot.Item, done: Bool, size: CGFloat) -> some View {
    let full = done && !flat
    return ZStack {
      Circle().fill(full ? palette.accent : palette.accent.opacity(flat ? 0.24 : 0.16))
        .widgetAccentable()
      Image(systemName: done ? "checkmark" : todaySymbol(item.icon))
        .font(.system(size: size * 0.47, weight: .bold))
        .foregroundStyle(full ? palette.background : palette.accent)
    }
    .frame(width: size, height: size)
  }

  /**
   * Today's things, or what it says when there are none. With a limit and more than fit, the last
   * line says how many are left out.
   */
  @ViewBuilder
  private func list(detailed: Bool, limit: Int?) -> some View {
    if items.isEmpty {
      rest
    } else {
      VStack(alignment: .leading, spacing: detailed ? 10 : 7) {
        ForEach(Array(items.prefix(shown(limit))), id: \.key) { item in
          row(item, done: done.contains(item.key), detailed: detailed)
        }
        if shown(limit) < items.count {
          Text((entry.snapshot?.moreText ?? "+{n}").replacingOccurrences(of: "{n}", with: String(items.count - shown(limit))))
            .font(.system(size: 12))
            .foregroundStyle(palette.muted)
        }
      }
    }
  }

  private func shown(_ limit: Int?) -> Int {
    guard let limit = limit, items.count > limit else { return items.count }
    return max(1, limit - 1)
  }

  /** Detailed: the name over its detail. Otherwise one line, with the detail only if it fits whole. */
  private func row(_ item: TodaySnapshot.Item, done: Bool, detailed: Bool) -> some View {
    HStack(spacing: detailed ? 10 : 8) {
      icon(item, done: done, size: detailed ? 30 : 22)
      if detailed {
        VStack(alignment: .leading, spacing: 1) {
          Text(item.name)
            .font(.system(size: 15, weight: .semibold))
            .foregroundStyle(done ? palette.muted : palette.text)
            .lineLimit(1)
          if done {
            Text("Hecho")
              .font(.system(size: 12, weight: .semibold))
              .foregroundStyle(palette.accent)
          } else if let detail = item.detail {
            Text(detail)
              .font(.system(size: 12))
              .foregroundStyle(palette.muted)
              .lineLimit(1)
          }
        }
      } else if let detail = item.detail, !done, family != .systemSmall {
        ViewThatFits(in: .horizontal) {
          HStack(alignment: .firstTextBaseline, spacing: 8) {
            name(item, done: done)
              .fixedSize()
            Text(detail)
              .font(.system(size: 12))
              .foregroundStyle(palette.muted)
              .lineLimit(1)
              .fixedSize()
          }
          name(item, done: done)
        }
      } else {
        name(item, done: done)
      }
      Spacer(minLength: 0)
    }
  }

  private func name(_ item: TodaySnapshot.Item, done: Bool) -> some View {
    Text(item.name)
      .font(.system(size: 14, weight: .medium))
      .foregroundStyle(done ? palette.muted : palette.text)
      .lineLimit(1)
  }

  /** The first of the six days after with something planned, if any. */
  private var nextPlanned: Int? {
    (1...6).first { !plan(on: day($0)).isEmpty }
  }

  /** A day with nothing, or no data yet: what it says and, if it is known, what comes next. */
  private var rest: some View {
    VStack(alignment: .leading, spacing: 4) {
      Text(entry.message)
        .font(.system(size: 15, weight: .semibold))
        .foregroundStyle(palette.text)
        .fixedSize(horizontal: false, vertical: true)
      if let next = nextPlanned {
        Text(
          (next == 1 ? "Mañana" : todayCapital(todayText(day(next), "EEEE"))) + ": "
            + plan(on: day(next)).map { $0.name }.joined(separator: " · ")
        )
        .font(.system(size: 12))
        .foregroundStyle(palette.muted)
        .lineLimit(2)
      }
    }
  }
}
