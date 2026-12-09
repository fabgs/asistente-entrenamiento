// Draws the «Hoy» widget of the iPhone to PNG files, with made-up plans: one image per case, with
// the small, the medium and the large widget side by side. There is no Mac here, so it runs on
// GitHub (.github/workflows/widget-preview.yml), which leaves the images in the branch ci-previews.
//
//   swiftc -parse-as-library targets/live/TodayWidget.swift targets/live/TodayWidgetStore.swift \
//     scripts/render_widget.swift -o render && ./render previews

import Foundation
import ImageIO
import SwiftUI
import WidgetKit

private typealias Thing = (key: String, icon: String, name: String, detail: String?)

private let dark = ["background": "#171B22", "text": "#F2F4F7", "muted": "#9AA4B2", "accent": "#4ADE80"]
private let light = ["background": "#FFFFFF", "text": "#111827", "muted": "#6B7280", "accent": "#16A34A"]

/** A week, Monday first. */
private let week: [[Thing]] = [
  [("r1", "dumbbell", "Torso A", "6 ejercicios"), ("c1", "walk", "Caminar", "5 km")],
  [("r2", "dumbbell", "Pierna", "5 ejercicios")],
  [("c2", "bike", "Bici estática", "30 min")],
  [("r3", "dumbbell", "Torso B", "6 ejercicios"), ("c3", "walk", "Caminar", "5 km")],
  [("r2", "dumbbell", "Pierna", "5 ejercicios"), ("c4", "swim", "Natación", "40 min")],
  [("c5", "sprint", "Sprints en la pista", "6 × 60 m")],
  [],
]

private let busyMonday: [Thing] = [
  ("r1", "dumbbell", "Torso A con nombre largo", "6 ejercicios"),
  ("r4", "dumbbell", "Core", "3 ejercicios"),
  ("c1", "walk", "Caminar", "5 km"),
  ("c6", "timer", "Elíptica", "20 min"),
  ("c7", "check", "Estiramientos", nil),
]

/** The sports of the cardio catalog (1.8.6), a few at a time: a symbol the system lacks would leave its disc empty. */
private let sports: [[Thing]] = [
  [("s1", "ski", "Esquí", nil), ("s2", "surf", "Surf", nil), ("s3", "kayak", "Piragüismo", nil), ("s4", "skate", "Patinar", nil), ("s5", "stairs", "Escaladora", nil)],
  [("s6", "climb", "Escalada", nil), ("s7", "soccer", "Fútbol", nil), ("s8", "basket", "Baloncesto", nil), ("s9", "tennis", "Tenis", nil), ("s10", "racket", "Pádel", "1 h")],
  [("s11", "box", "Saco de boxeo", nil), ("s12", "martial", "Artes marciales", nil), ("s13", "dance", "Baile", nil), ("s14", "yoga", "Yoga", nil), ("s15", "stretch", "Estiramientos", nil)],
  [("s16", "rope", "Comba", nil), ("s17", "hiit", "HIIT", "20 min"), ("s18", "nordic", "Marcha nórdica", nil)],
]

private func snapshot(_ days: [[Thing]], done: [String] = [], doneDate: String = "", colors: [String: String] = dark) -> TodaySnapshot {
  let json: [String: Any] = [
    "days": days.map { day in
      day.map { thing -> [String: Any] in
        var item: [String: Any] = ["key": thing.key, "icon": thing.icon, "name": thing.name]
        if let detail = thing.detail { item["detail"] = detail }
        return item
      }
    },
    "doneDate": doneDate,
    "done": done,
    "restText": "Hoy no toca nada",
    "moreText": "+{n} más",
    "colors": colors,
  ]
  let data = try! JSONSerialization.data(withJSONObject: json)
  return try! JSONDecoder().decode(TodaySnapshot.self, from: data)
}

private func date(_ day: Int) -> Date {
  DateComponents(calendar: Calendar.current, year: 2026, month: 12, day: day, hour: 12).date!
}

private func entry(_ day: Int, _ snapshot: TodaySnapshot?) -> TodayEntry {
  TodayEntry(date: date(day), snapshot: snapshot, message: snapshot?.restText ?? "Abre Entreno para ver tu día")
}

private func widget(_ entry: TodayEntry, _ family: WidgetFamily, _ width: CGFloat, _ height: CGFloat, flat: Bool) -> some View {
  let palette = TodayPalette(entry.snapshot?.colors)
  // The sizes of an iPhone 16 and the margins iOS gives a widget.
  return TodayWidgetContent(entry: entry, family: family, palette: palette, flat: flat)
    .padding(16)
    .frame(width: width, height: height)
    .background(TodayBackground(palette: palette))
    .clipShape(RoundedRectangle(cornerRadius: 24, style: .continuous))
}

/** `flat`: what the widget draws on a tinted or clear home screen, here still with its own colours. */
private func sheet(_ entry: TodayEntry, flat: Bool) -> some View {
  HStack(alignment: .top, spacing: 24) {
    widget(entry, .systemSmall, 158, 158, flat: flat)
    widget(entry, .systemMedium, 338, 158, flat: flat)
    widget(entry, .systemLarge, 338, 354, flat: flat)
  }
  .padding(24)
  .background(Color(red: 0.62, green: 0.36, blue: 0.16))
}

@main
struct RenderWidget {
  @MainActor
  static func main() throws {
    let folder = URL(fileURLWithPath: CommandLine.arguments.count > 1 ? CommandLine.arguments[1] : "previews")
    try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)

    var busy = week
    busy[0] = busyMonday
    let sporty = sports.enumerated().map { index, day -> (String, TodayEntry) in
      var days = week
      days[0] = day
      return ("9-deportes-\(index + 1)", entry(7, snapshot(days)))
    }
    let cases: [(String, TodayEntry)] = sporty + [
      ("1-uno", entry(5, snapshot(week))),
      ("2-dos", entry(3, snapshot(week))),
      ("3-uno-hecho-de-dos", entry(3, snapshot(week, done: ["r3"], doneDate: "2026-12-03"))),
      ("4-todo-hecho", entry(5, snapshot(week, done: ["c5"], doneDate: "2026-12-05"))),
      ("5-descanso", entry(6, snapshot(week))),
      ("6-cinco", entry(7, snapshot(busy))),
      ("7-sin-datos", entry(5, nil)),
      ("8-claro", entry(3, snapshot(week, done: ["r3"], doneDate: "2026-12-03", colors: light))),
      ("10-tintado-uno-hecho", entry(3, snapshot(week, done: ["r3"], doneDate: "2026-12-03"))),
    ]
    for (name, entry) in cases {
      let renderer = ImageRenderer(content: sheet(entry, flat: name.hasPrefix("10-")))
      renderer.scale = 2
      let url = folder.appendingPathComponent(name + ".png")
      guard
        let image = renderer.cgImage,
        let file = CGImageDestinationCreateWithURL(url as CFURL, "public.png" as CFString, 1, nil)
      else {
        throw CocoaError(.fileWriteUnknown)
      }
      CGImageDestinationAddImage(file, image, nil)
      guard CGImageDestinationFinalize(file) else { throw CocoaError(.fileWriteUnknown) }
      print(url.lastPathComponent, image.width, image.height)
    }
  }
}
