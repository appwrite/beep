import { Storage } from 'expo-sqlite/kv-store';

import { call, demo } from '@/appwrite/client';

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
export async function syncSeen(accountId: string): Promise<string[]> {
  const batch = pending(accountId).slice(0, 100);
  if (demo) {
    return pending(accountId);
  }
  const { slugs } = await call<{ slugs: string[] }>(
    batch.length ? 'put' : 'get',
    '/account/changelog/seen',
    batch.length ? { accountId, slugs: batch } : { accountId },
  );
  if (batch.length) {
    Storage.setItemSync(
      pendingKey(accountId),
      JSON.stringify(pending(accountId).filter((slug) => !batch.includes(slug))),
    );
  }
  return [...new Set([...slugs, ...pending(accountId)])];
}
