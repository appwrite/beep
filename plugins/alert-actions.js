const { AndroidConfig, withAndroidManifest } = require('expo/config-plugins');

// Expo reads the headless loader from the app manifest. Only the app can override the library's default.
const loader = 'org.unimodules.core.AppLoader#react-native-headless';

module.exports = function withAlertActions(config) {
  return withAndroidManifest(config, (manifest) => {
    const android = AndroidConfig.Manifest.ensureToolsAvailable(manifest.modResults);
    const application = AndroidConfig.Manifest.getMainApplicationOrThrow(android);
    const metadata = (application['meta-data'] ?? []).filter((entry) => entry.$['android:name'] !== loader);
    metadata.push({
      $: {
        'android:name': loader,
        'android:value': 'io.appwrite.beep.notifications.AlertAppLoader',
        'tools:replace': 'android:value',
      },
    });
    application['meta-data'] = metadata;
    return manifest;
  });
};
