import { Storage } from 'expo-sqlite/kv-store';

import type { User } from '@/auth/session';
import { account, call, demo } from '@/appwrite/client';

function pendingKey(accountId: string) {
  return `changelog-pending:${accountId}`;
}

function pending(accountId: string): string[] {
  return JSON.parse(Storage.getItemSync(pendingKey(accountId)) ?? '[]');
}

export function queueSeen(accountId: string, slugs: string[]) {
  Storage.setItemSync(pendingKey(accountId), JSON.stringify([...new Set([...pending(accountId), ...slugs])]));
}

/** Persist before sending. Only remove the batch the server accepted, so a read made during the request survives. */
export async function syncSeen(accountId: string, initialAccount?: User): Promise<string[]> {
  const batch = pending(accountId).slice(0, 100);
  if (demo) {
    return pending(accountId);
  }
  if (!batch.length) {
    const current = initialAccount ?? (await account.get());
    if (current.$id !== accountId) throw new Error('The signed-in account changed.');
    const prefs = current.prefs;
    const seen = prefs && 'console.changelog.seen' in prefs ? prefs['console.changelog.seen'] : undefined;
    return Array.isArray(seen) ? seen.filter((slug): slug is string => typeof slug === 'string') : [];
  }
  const { slugs } = await call<{ slugs: string[] }>('patch', '/account/changelog/receipts', {
    accountId,
    slugs: batch,
  });
  Storage.setItemSync(
    pendingKey(accountId),
    JSON.stringify(pending(accountId).filter((slug) => !batch.includes(slug))),
  );
  return [...new Set([...slugs, ...pending(accountId)])];
}
