import Foundation

/**
 * Where the app leaves the data of the «Hoy» widget (1.7.1) for the widget to read: a file in the App
 * Group both are signed with. SideStore signs with a free Apple ID and registers the group with the
 * team's id at the end («group.com.fabgs.entreno.widget.ABCDE12345»), so its real name is read from
 * the provisioning profile it leaves in each bundle; with a signature of one's own it is the plain one.
 *
 * This file is twice, in modules/rest-timer/ios/ (the app) and in targets/live/ (the widget), the
 * same in both: change them together.
 */
enum TodayWidgetStore {
  static let baseGroup = "group.com.fabgs.entreno.widget"
  static let kind = "EntrenoToday"
  private static let fileName = "today-widget.json"

  /** The group of the signature, or nil when its profile has none. */
  static let signedGroup: String? = {
    guard
      let url = Bundle.main.url(forResource: "embedded", withExtension: "mobileprovision"),
      let data = try? Data(contentsOf: url),
      // The profile is a signed envelope with a property list inside, as plain text.
      let start = data.range(of: Data("<?xml".utf8)),
      let end = data.range(of: Data("</plist>".utf8), in: start.upperBound..<data.endIndex),
      let plist = try? PropertyListSerialization.propertyList(
        from: data.subdata(in: start.lowerBound..<end.upperBound), options: [], format: nil),
      let entitlements = (plist as? [String: Any])?["Entitlements"] as? [String: Any],
      let groups = entitlements["com.apple.security.application-groups"] as? [String]
    else {
      return nil
    }
    return groups.first { $0.hasPrefix(baseGroup) }
  }()

  /** The shared folder, or nil when the signature gives no access to the group. */
  static let container: URL? = {
    for group in [signedGroup, baseGroup].compactMap({ $0 }) {
      if let url = FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: group) {
        return url
      }
    }
    return nil
  }()

  static func read() -> Data? {
    guard let folder = container else { return nil }
    return try? Data(contentsOf: folder.appendingPathComponent(fileName))
  }

  /** True when what is written changed. */
  static func write(_ json: String) -> Bool {
    guard let folder = container else { return false }
    let url = folder.appendingPathComponent(fileName)
    let data = Data(json.utf8)
    if let old = try? Data(contentsOf: url), old == data { return false }
    do {
      try data.write(to: url, options: .atomic)
      return true
    } catch {
      return false
    }
  }
}
