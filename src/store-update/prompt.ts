import { Storage } from 'expo-sqlite/kv-store';

import { type PlayUpdate } from '@/store-update/play';

/** When Google Play last asked to download an update. */
const askedKey = 'storeUpdateAsked';
/** When the person last put off restarting into a downloaded one. */
const postponedKey = 'storeUpdatePostponed';
const quiet = 3 * 24 * 60 * 60 * 1000;

function isQuiet(key: string, now: number): boolean {
  const last = Storage.getItemSync(key);
  return last !== null && now - Number(last) < quiet;
}

/**
 * Offers a new version through Google Play, at most once every three days whatever the answer. Returns whether one is
 * downloaded and the person should be offered a restart, which "Not now" also puts off for three days.
 */
export async function checkForUpdate(play: PlayUpdate, now = Date.now()): Promise<boolean> {
  const status = await play.getStatus();
  if (status === 'downloaded') {
    return !isQuiet(postponedKey, now);
  }
  if (status === 'available' && !isQuiet(askedKey, now)) {
    // Saved first: closing Play's prompt brings the app back to the foreground, which checks again.
    Storage.setItemSync(askedKey, String(now));
    await play.start();
  }
  return false;
}

export function postponeRestart(now = Date.now()): void {
  Storage.setItemSync(postponedKey, String(now));
}
