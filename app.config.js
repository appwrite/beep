// Android pushes go through Firebase Cloud Messaging, which needs the Firebase project's
// google-services.json. Point GOOGLE_SERVICES_JSON at it (an EAS file secret in CI); without it the
// app builds and runs, and Android just can't register for pushes.
//
// The preview APK (APP_VARIANT=preview) is its own Android app. Google Play re-signs its builds, so an
// APK sideloaded under the Play package can never take a Play update; under its own package it installs
// beside the Play app instead of in its place.
const preview = process.env.APP_VARIANT === 'preview';

module.exports = ({ config }) => ({
  ...config,
  ...(preview ? { name: `${config.name} Preview` } : {}),
  android: {
    ...config.android,
    ...(preview ? { package: `${config.android.package}.preview` } : {}),
    ...(process.env.GOOGLE_SERVICES_JSON ? { googleServicesFile: process.env.GOOGLE_SERVICES_JSON } : {}),
  },
});
