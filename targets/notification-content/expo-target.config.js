// Draws the expanded view of alert pushes. iOS would otherwise stretch the urgency icon attached as the thumbnail to
// the full width of the card; this shows it small beside the title and body instead. The notification service
// extension puts alert pushes in the `alert` category, which is what routes them here.
/** @type {import('@bacons/apple-targets/app.plugin').Config} */
module.exports = {
  type: 'notification-content',
  deploymentTarget: '16.4',
};
