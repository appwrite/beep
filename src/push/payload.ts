import type { Notification } from 'expo-notifications';

import { severities, type Severity } from '@/alerts/severity';
import { isTrusted } from '@/appwrite/urls';
import { type Action, actions } from '@/push/categories';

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
  /**
   * Set only on the notification Beep posts after one of an alert push's buttons ran: what the button did, so the
   * alert can say so when that notification is tapped.
   */
  outcome?: Outcome;
  /** On that notification: the button that ran, so Try again can run it again. */
  action?: Action;
  /** On that notification: the alert's name, which its title no longer leads with. */
  name?: string;
  /** On an Acknowledged notification: when the button acknowledged, so Undo leaves a later acknowledgement alone. */
  acknowledgedAt?: string;
};

/** What a push's button did: the notification Beep posts after it says so, and leads to the alert. */
export type Outcome = 'acknowledged' | 'unacknowledged' | 'snoozed' | 'resumed' | 'muted' | 'unmuted' | 'failed';

const outcomes: Outcome[] = ['acknowledged', 'unacknowledged', 'snoozed', 'resumed', 'muted', 'unmuted', 'failed'];

/**
 * Reads the alert from a push. APNs delivers the payload's `data` beside `aps`, which expo-notifications
 * exposes on the push trigger rather than as `content.data`. FCM delivers the same fields flat as the
 * message's data, on the trigger while the app runs and as `content.data` when a tap launches it. A response handed to
 * a background task on Android carries a notification Beep posted itself as `content.dataString`, as JSON.
 */
export type Push = AlertPush | ChangelogPush | BillingPush;

/** `messageId` is the Appwrite Messaging message that sent it, for analytics. Alert pushes don't go through Messaging. */
export type ChangelogPush = { type: 'changelog'; slug: string; messageId?: string };

/** A billing failure, which has no alert in Beep, so a tap opens its Console page. */
export type BillingPush = { type: 'billing'; url: string };

/**
 * Sent silently to every device when alerts are read anywhere, here or in the Console, so each takes down those alerts'
 * pushes. It is never shown, so it stays out of `Push` and the paths that open one.
 */
export type ReadPush = { type: 'read'; alertIds: string[] };

export function readReadPush(fields: Record<string, unknown> | null): ReadPush | null {
  if (fields?.type !== 'read' || typeof fields.alertIds !== 'string') {
    return null;
  }
  return { type: 'read', alertIds: fields.alertIds.split(',').filter((alertId) => alertId !== '') };
}

/**
 * The fields of a push handed to the background task: what the push sent beside `aps` on iOS, nested under `data` when
 * the server nests them as it does for alert pushes, and the FCM message's data on Android, flat.
 */
export function readTaskData(payload: Record<string, unknown>): Record<string, unknown> | null {
  const outer = payload.data;
  if (typeof outer !== 'object' || outer === null) {
    return null;
  }
  const inner = (outer as Record<string, unknown>).data;
  return (typeof inner === 'object' && inner !== null ? inner : outer) as Record<string, unknown>;
}

export function readNotification(notification: Notification): Push | null {
  const fields = readData(notification);
  if (fields === null) {
    return null;
  }
  if (
    fields.type === 'changelog' &&
    typeof fields.slug === 'string' &&
    /^[a-z0-9][a-z0-9-]{0,127}$/.test(fields.slug)
  ) {
    return {
      type: 'changelog',
      slug: fields.slug,
      ...(typeof fields.messageId === 'string' && fields.messageId !== '' ? { messageId: fields.messageId } : {}),
    };
  }
  // A push can carry any address, so only one on Appwrite's own hosts is opened.
  if (fields.type === 'billing') {
    return typeof fields.url === 'string' && isTrusted(fields.url) ? { type: 'billing', url: fields.url } : null;
  }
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
    ...(outcomes.includes(fields.outcome as Outcome) ? { outcome: fields.outcome as Outcome } : {}),
    ...(Object.values<unknown>(actions).includes(fields.action) ? { action: fields.action as Action } : {}),
    ...(text('acknowledgedAt') === '' ? {} : { acknowledgedAt: text('acknowledgedAt') }),
    ...(text('name') === '' ? {} : { name: text('name') }),
  };
}

/** The fields a notification carries, wherever the platform put them. */
export function readData(notification: Notification): Record<string, unknown> | null {
  const trigger = notification.request.trigger;
  const push = trigger !== null && 'type' in trigger && trigger.type === 'push' ? trigger : undefined;
  const content = notification.request.content.data;
  const data = push?.payload?.data ?? push?.remoteMessage?.data ?? content?.data ?? parse(notification) ?? content;
  return typeof data === 'object' && data !== null ? (data as Record<string, unknown>) : null;
}

export function readPush(notification: Notification): AlertPush | null {
  const push = readNotification(notification);
  return push?.type === 'alert' ? push : null;
}

function parse(notification: Notification): unknown {
  const serialized = (notification.request.content as { dataString?: unknown }).dataString;
  if (typeof serialized !== 'string') {
    return undefined;
  }
  try {
    return JSON.parse(serialized);
  } catch {
    return undefined;
  }
}
