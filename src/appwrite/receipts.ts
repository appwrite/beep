import { Storage } from 'expo-sqlite/kv-store';

import type { User } from '@/auth/session';
import { account, call, demo } from '@/appwrite/client';

type ReceiptType = 'changelog';

export function pendingKey(type: ReceiptType, accountId: string) {
  return `${type}-pending:${accountId}`;
}

function pending(type: ReceiptType, accountId: string): string[] {
  return JSON.parse(Storage.getItemSync(pendingKey(type, accountId)) ?? '[]');
}

export function queueReceipts(type: ReceiptType, accountId: string, ids: string[]) {
  Storage.setItemSync(pendingKey(type, accountId), JSON.stringify([...new Set([...pending(type, accountId), ...ids])]));
}

/** Persist before sending. Only remove the batch the server accepted, so a read made during the request survives. */
export async function syncReceipts(type: ReceiptType, accountId: string, initialAccount?: User): Promise<string[]> {
  const batch = pending(type, accountId).slice(0, 100);
  if (demo) {
    return pending(type, accountId);
  }
  if (!batch.length) {
    const current = initialAccount ?? (await account.get());
    if (current.$id !== accountId) throw new Error('The signed-in account changed.');
    const prefs = current.prefs;
    const groups = prefs && 'console.receipts' in prefs ? prefs['console.receipts'] : undefined;
    const seen = groups && typeof groups === 'object' ? (groups as Record<string, unknown>)[type] : undefined;
    return Array.isArray(seen) ? seen.filter((id): id is string => typeof id === 'string') : [];
  }
  const { ids } = await call<{ ids: string[] }>('patch', `/account/receipts/${type}`, {
    accountId,
    ids: batch,
  });
  Storage.setItemSync(
    pendingKey(type, accountId),
    JSON.stringify(pending(type, accountId).filter((id) => !batch.includes(id))),
  );
  return [...new Set([...ids, ...pending(type, accountId)])];
}
