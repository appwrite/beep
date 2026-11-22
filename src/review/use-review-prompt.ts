import * as StoreReview from 'expo-store-review';
import { Storage } from 'expo-sqlite/kv-store';
import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

const key = 'review';
const opens = 5;
const days = 3;

type State = {
  /** When the app was first opened signed in, in milliseconds. */
  since: number;
  count: number;
  asked: boolean;
};

type Alerts = {
  /** How many alerts are firing unhandled, or undefined before any have loaded. */
  firing: number | undefined;
  /** When the alerts were last read from the server, in milliseconds. */
  updatedAt: number;
};

/**
 * Asks for a store rating once, after the app has been opened signed in five times over at least three days. Each
 * launch or return to the foreground counts once alerts have been read fresh since then and nothing is firing:
 * cached alerts may be a day old, and someone in the middle of an incident shouldn't be asked how they like the app.
 * The stores decide whether the prompt actually shows.
 */
export function useReviewPrompt({ firing, updatedAt }: Alerts): void {
  const [opened, setOpened] = useState(Date.now);
  const counted = useRef(0);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => state === 'active' && setOpened(Date.now()));
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    if (firing !== 0 || updatedAt < opened || counted.current === opened) {
      return;
    }
    counted.current = opened;
    prompt().catch(() => undefined);
  }, [firing, updatedAt, opened]);
}

async function prompt(): Promise<void> {
  const saved = await Storage.getItem(key);
  const state: State = saved ? JSON.parse(saved) : { since: Date.now(), count: 0, asked: false };
  if (state.asked) {
    return;
  }
  state.count += 1;
  const due = state.count >= opens && Date.now() - state.since >= days * 24 * 60 * 60 * 1000;
  if (due && (await StoreReview.hasAction())) {
    state.asked = true;
    await StoreReview.requestReview();
  }
  await Storage.setItem(key, JSON.stringify(state));
}
