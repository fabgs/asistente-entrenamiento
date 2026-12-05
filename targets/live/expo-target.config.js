/**
 * The widget extension: the Live Activity (1.5.7) and the «Hoy» widget (1.7.1), added to the iOS project
 * by @bacons/apple-targets on prebuild. No entitlements here: the build is not signed, and the App Group
 * of the widget is declared afterwards (signing/ios-app-group.entitlements, .github/workflows/ios.yml)
 * for SideStore to register it with a free Apple ID.
 */
module.exports = () => ({
  type: 'widget',
  name: 'EntrenoLive',
  displayName: 'Entreno',
  bundleIdentifier: '.live',
  deploymentTarget: '16.4',
});
