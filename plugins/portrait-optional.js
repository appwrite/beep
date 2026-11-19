// The app locks to portrait, and Google Play reads a portrait screenOrientation as a required
// android.hardware.screen.portrait feature, which hides the app from devices that report no portrait screen
// (some Chromebooks, Android XR). Declaring the feature optional keeps the lock without filtering anyone out.
const { withAndroidManifest } = require('expo/config-plugins');

const feature = 'android.hardware.screen.portrait';

module.exports = function withPortraitOptional(config) {
  return withAndroidManifest(config, (manifest) => {
    const features = (manifest.modResults.manifest['uses-feature'] ?? []).filter(
      (entry) => entry.$['android:name'] !== feature,
    );
    features.push({ $: { 'android:name': feature, 'android:required': 'false' } });
    manifest.modResults.manifest['uses-feature'] = features;
    return manifest;
  });
};
