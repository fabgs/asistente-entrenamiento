// Android recreates the activity when the system font size changes, and expo-router then closes the
// app at the next navigation («The imperative router is unavailable before the first render has
// finished», seen at 130 % on 2026-11-11). Declaring `fontScale` in `android:configChanges` keeps the
// activity: React Native gets the new scale as a configuration change instead (PLAN.md fase 36.8).
const { withAndroidManifest } = require('expo/config-plugins');

function addFontScale(manifest) {
  const activities = manifest.manifest.application?.[0]?.activity ?? [];
  const main = activities.find((a) => a.$['android:name'] === '.MainActivity');
  if (!main) throw new Error('withFontScaleConfigChange: no .MainActivity in AndroidManifest.xml');
  const changes = (main.$['android:configChanges'] ?? '').split('|').filter(Boolean);
  if (!changes.includes('fontScale')) changes.push('fontScale');
  main.$['android:configChanges'] = changes.join('|');
  return manifest;
}

module.exports = function withFontScaleConfigChange(config) {
  return withAndroidManifest(config, (cfg) => {
    cfg.modResults = addFontScale(cfg.modResults);
    return cfg;
  });
};
