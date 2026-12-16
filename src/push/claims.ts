import { openDatabaseAsync } from 'expo-sqlite';
import { Storage } from 'expo-sqlite/kv-store';

import type { Action } from '@/push/categories';

const day = 86_400_000;

/** Android can deliver one press to both a headless task and the app. Only the runtime that claims it runs it. */
export async function claim(identifier: string, action: Action, now = Date.now()): Promise<boolean> {
  // Each press owns its connection so another press can't close it or change its last write count.
  const db = await openDatabaseAsync('push-actions.db', { useNewConnection: true });
  try {
    await db.execAsync(`
      PRAGMA busy_timeout = 5000;
      CREATE TABLE IF NOT EXISTS claims (key TEXT PRIMARY KEY NOT NULL, at INTEGER NOT NULL);
    `);

    // Keep presses from before the upgrade. Concurrent imports and an interrupted cleanup are safe to repeat.
    const legacy = Storage.getItemSync('pushActions');
    if (legacy !== null) {
      await db.runAsync(
        `INSERT OR IGNORE INTO claims (key, at)
         SELECT key, value FROM json_each(CASE WHEN json_valid(?) THEN ? ELSE '{}' END) WHERE type = 'integer'`,
        legacy,
        legacy,
      );
      Storage.removeItemSync('pushActions');
    }

    const key = `${identifier}:${action}`;
    const cutoff = now - day;
    await db.runAsync('DELETE FROM claims WHERE at <= ? AND key <> ?', cutoff, key);
    // Decide this key's expiry in the write itself. A concurrent import can restore an old row after cleanup.
    const result = await db.runAsync(
      `INSERT INTO claims (key, at) VALUES (?, ?)
       ON CONFLICT(key) DO UPDATE SET at = excluded.at WHERE claims.at <= ?`,
      key,
      now,
      cutoff,
    );
    return result.changes === 1;
  } finally {
    await db.closeAsync();
  }
}
