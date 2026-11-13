// Puts an urgency icon on alert pushes. The console's alert pushes set `mutable-content`, so iOS hands them to this
// extension before showing them; it attaches the PNG for the alert's level from urgency/ and changes nothing else.
/** @type {import('@bacons/apple-targets/app.plugin').Config} */
module.exports = {
  type: 'notification-service',
  deploymentTarget: '16.4',
};
