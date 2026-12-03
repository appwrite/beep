// Puts an urgency icon on alert pushes. The console's alert pushes set `mutable-content`, so iOS hands them to this
// extension before showing them; it attaches the PNG for the alert's level from urgency/ and sets the `alert` category,
// which hands the expanded view to targets/notification-content.
// It also counts every push as received, reading where to send that from the app group the app writes it to.
/** @type {import('@bacons/apple-targets/app.plugin').ConfigFunction} */
module.exports = (config) => ({
  type: 'notification-service',
  deploymentTarget: '16.4',
  entitlements: {
    'com.apple.security.application-groups': config.ios.entitlements['com.apple.security.application-groups'],
  },
});
