import { Storage } from 'expo-sqlite/kv-store';

import type { AlertPush } from '@/push/payload';

/**
 * A tap on a notification can reach a JavaScript runtime with no screens: on Android, a button pressed while the app
 * wasn't running starts a headless one, and the system then hands the next tap to its listener rather than to the app
 * the tap opens. That runtime leaves the push here for the app's runtime to open once its screens are up.
 */
const key = 'pushToOpen';
const fresh = 5 * 60_000;

let screens = false;

/** The app's screens are up in this runtime, so it opens taps itself. */
export function showingScreens(): void {
  screens = true;
}

export function hasScreens(): boolean {
  return screens;
}

export function handOff(push: AlertPush, now: number = Date.now()): void {
  Storage.setItemSync(key, JSON.stringify({ push, at: now }));
}

/** The push a screenless runtime left in the last few minutes, if any, forgotten once taken. */
export function takeHandOff(now: number = Date.now()): AlertPush | null {
  const stored = Storage.getItemSync(key);
  if (stored === null) {
    return null;
  }
  Storage.removeItemSync(key);
  try {
    const { push, at } = JSON.parse(stored) as { push: AlertPush; at: number };
    return now - at < fresh ? push : null;
  } catch {
    return null;
  }
}
