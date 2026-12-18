import * as Notifications from 'expo-notifications';

import { readAlerts, syncAlertReads } from '@/alerts/reads';
import { syncReceipts } from '@/appwrite/receipts';
import { readNotification } from '@/push/payload';

/**
 * Takes down the pushes still showing for things this account has read, here or in the Console, so reading an alert
 * or an update in one place clears it from the other. Beep's own reports of what a button did stay up, since they
 * offer Undo. Runs whenever Beep comes to the foreground, which is the one time it can be sure to run.
 */
export async function clearRead(accountId: string): Promise<void> {
  const presented = await Notifications.getPresentedNotificationsAsync();
  const alerts = new Map<string, string[]>();
  const updates = new Map<string, string[]>();
  for (const notification of presented) {
    const push = readNotification(notification);
    const identifier = notification.request.identifier;
    if (push?.type === 'alert' && push.outcome === undefined) {
      alerts.set(push.alertId, [...(alerts.get(push.alertId) ?? []), identifier]);
    } else if (push?.type === 'changelog') {
      updates.set(push.slug, [...(updates.get(push.slug) ?? []), identifier]);
    }
  }
  if (!alerts.size && !updates.size) {
    return;
  }

  // This device's own reads first, so an alert read offline counts.
  await syncAlertReads(accountId).catch(() => undefined);
  const [readAlertIds, seenSlugs] = await Promise.all([
    alerts.size ? readAlerts([...alerts.keys()]).catch(() => new Set<string>()) : new Set<string>(),
    updates.size ? syncReceipts('changelog', accountId).catch((): string[] => []) : ([] as string[]),
  ]);
  const stale = [
    ...[...alerts].filter(([alertId]) => readAlertIds.has(alertId)),
    ...[...updates].filter(([slug]) => seenSlugs.includes(slug)),
  ].flatMap(([, identifiers]) => identifiers);
  await Promise.all(
    stale.map((identifier) => Notifications.dismissNotificationAsync(identifier).catch(() => undefined)),
  );
}
