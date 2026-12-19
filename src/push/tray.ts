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
  const alerts = showingAlerts(presented);
  const updates = new Map<string, string[]>();
  for (const notification of presented) {
    const push = readNotification(notification);
    if (push?.type === 'changelog') {
      updates.set(push.slug, [...(updates.get(push.slug) ?? []), notification.request.identifier]);
    }
  }
  // This device's own reads first, so an alert read offline counts. They go even with nothing left to clear: a push
  // button pressed offline replaces its alert's push with a report, and its read would otherwise wait for another.
  await syncAlertReads(accountId).catch(() => undefined);
  if (!alerts.size && !updates.size) {
    return;
  }
  const [readAlertIds, seenSlugs] = await Promise.all([
    alerts.size ? readAlerts([...alerts.keys()]).catch(() => new Set<string>()) : new Set<string>(),
    updates.size ? syncReceipts('changelog', accountId).catch((): string[] => []) : ([] as string[]),
  ]);
  const stale = [
    ...[...alerts].filter(([alertId]) => readAlertIds.has(alertId)),
    ...[...updates].filter(([slug]) => seenSlugs.includes(slug)),
  ].flatMap(([, identifiers]) => identifiers);
  await dismiss(stale);
}

/** Takes down the alerts' pushes, for a read push that says they were read elsewhere. It needs no request. */
export async function dismissAlerts(alertIds: string[]): Promise<void> {
  const alerts = showingAlerts(await Notifications.getPresentedNotificationsAsync());
  await dismiss(alertIds.flatMap((alertId) => alerts.get(alertId) ?? []));
}

/** The alert pushes showing, by alert. Beep's own reports of what a button did are left out, since they offer Undo. */
function showingAlerts(presented: Notifications.Notification[]): Map<string, string[]> {
  const alerts = new Map<string, string[]>();
  for (const notification of presented) {
    const push = readNotification(notification);
    if (push?.type === 'alert' && push.outcome === undefined) {
      alerts.set(push.alertId, [...(alerts.get(push.alertId) ?? []), notification.request.identifier]);
    }
  }
  return alerts;
}

async function dismiss(identifiers: string[]): Promise<void> {
  await Promise.all(
    identifiers.map((identifier) => Notifications.dismissNotificationAsync(identifier).catch(() => undefined)),
  );
}
