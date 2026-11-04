// Android pushes go through Firebase Cloud Messaging, which needs the Firebase project's
// google-services.json. Point GOOGLE_SERVICES_JSON at it (an EAS file secret in CI); without it the
// app builds and runs, and Android just can't register for pushes.
module.exports = ({ config }) => ({
  ...config,
  android: {
    ...config.android,
    ...(process.env.GOOGLE_SERVICES_JSON ? { googleServicesFile: process.env.GOOGLE_SERVICES_JSON } : {}),
  },
});
