// Adds Apple's Critical Alerts entitlement, which lets an alert ring through silent mode, Do Not Disturb
// and Sleep. Apple grants it per app on request; a device or TestFlight build whose provisioning profile
// lacks it fails to sign, so set `enabled` to false for those builds until the grant lands. Without the
// entitlement the app still runs and critical pushes arrive as normal ones.
// `aps-environment` comes from the expo-notifications plugin.
const { withEntitlementsPlist } = require('expo/config-plugins');

const entitlement = 'com.apple.developer.usernotifications.critical-alerts';

module.exports = function withCriticalAlerts(config, { enabled = true } = {}) {
  // The app reads this to tell a build without the entitlement from a person who declined critical alerts.
  config.extra = { ...config.extra, criticalAlerts: enabled };
  return withEntitlementsPlist(config, (plist) => {
    if (enabled) {
      plist.modResults[entitlement] = true;
    } else {
      delete plist.modResults[entitlement];
    }
    return plist;
  });
};
