import type { Notification } from 'expo-notifications';

import { severities, type Severity } from '@/alerts/severity';

export type AlertStatus = 'firing' | 'resolved';

/** The `data` of an alert push, as the console's Notifications worker sends it. Budget alerts have no project. */
export type AlertPush = {
  type: 'alert';
  status: AlertStatus;
  /** Servers from before severities leave it out, so a missing or unknown level reads as the console's default. */
  severity: Severity;
  alertId: string;
  monitorId: string;
  organizationId: string;
  projectId: string;
  url: string;
  unsubscribeToken: string;
};

/**
 * Reads the alert from a push. APNs delivers the payload's `data` beside `aps`, which expo-notifications
 * exposes on the push trigger rather than as `content.data`. FCM delivers the same fields flat as the
 * message's data, on the trigger while the app runs and as `content.data` when a tap launches it.
 */
export function readPush(notification: Notification): AlertPush | null {
  const trigger = notification.request.trigger;
  const push = trigger !== null && 'type' in trigger && trigger.type === 'push' ? trigger : undefined;
  const content = notification.request.content.data;
  const data = push?.payload?.data ?? push?.remoteMessage?.data ?? content?.data ?? content;
  if (typeof data !== 'object' || data === null) {
    return null;
  }
  const fields = data as Record<string, unknown>;
  if (fields.type !== 'alert' || typeof fields.alertId !== 'string' || fields.alertId === '') {
    return null;
  }
  const text = (key: string): string => (typeof fields[key] === 'string' ? (fields[key] as string) : '');
  return {
    type: 'alert',
    status: fields.status === 'resolved' ? 'resolved' : 'firing',
    severity: severities.find((severity) => severity === fields.severity) ?? 'warning',
    alertId: fields.alertId,
    monitorId: text('monitorId'),
    organizationId: text('organizationId'),
    projectId: text('projectId'),
    url: text('url'),
    unsubscribeToken: text('unsubscribeToken'),
  };
}
