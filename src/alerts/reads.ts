import { Query } from '@appwrite.io/console';
import { Storage } from 'expo-sqlite/kv-store';

import { call, demo } from '@/appwrite/client';

/**
 * Alerts this person opened or acted on in Beep, sent to the Console inbox so its notification about the alert reads
 * as read there too. Kept per account and on disk first, so a read made offline, or from a push button while Android
 * runs Beep headless, is sent on a later try.
 */
const subjectType = 'alerts';

/** One request's worth: the server changes at most 100 notifications at a time. */
const batchSize = 100;

/** An alert waits at most this long behind newer ones, so a server that never takes them doesn't grow the list. */
const kept = 500;

export function pendingKey(accountId: string) {
  return `alert-reads-pending:${accountId}`;
}

function pending(accountId: string): string[] {
  return JSON.parse(Storage.getItemSync(pendingKey(accountId)) ?? '[]');
}

/** Records the alerts as read, then tries to send every read this account has waiting. */
export async function markAlertsRead(accountId: string, alertIds: string[]): Promise<void> {
  const ids = [...new Set([...pending(accountId), ...alertIds])].slice(-kept);
  Storage.setItemSync(pendingKey(accountId), JSON.stringify(ids));
  return syncAlertReads(accountId);
}

/** Sends the waiting reads. Only the batch the server took leaves the list, so a read made meanwhile stays. */
export async function syncAlertReads(accountId: string): Promise<void> {
  const batch = pending(accountId).slice(0, batchSize);
  if (demo || !batch.length) {
    return;
  }
  await call('patch', '/notifications', {
    read: true,
    queries: [Query.equal('subjectType', subjectType), Query.equal('subjectId', batch)],
  });
  Storage.setItemSync(pendingKey(accountId), JSON.stringify(pending(accountId).filter((id) => !batch.includes(id))));
}

/** Which of these alerts the signed-in person's Console inbox shows as read. */
export async function readAlerts(alertIds: string[]): Promise<Set<string>> {
  const ids = [...new Set(alertIds)].slice(0, batchSize);
  if (demo || !ids.length) {
    return new Set();
  }
  const { notifications } = await call<{ notifications: { subjectId: string }[] }>('get', '/notifications', {
    queries: [
      Query.equal('subjectType', subjectType),
      Query.equal('subjectId', ids),
      Query.equal('read', true),
      Query.limit(batchSize),
    ],
    total: false,
  });
  return new Set(notifications.map((notification) => notification.subjectId));
}
