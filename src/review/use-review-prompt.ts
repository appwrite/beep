import * as StoreReview from 'expo-store-review';
import { Storage } from 'expo-sqlite/kv-store';
import { useEffect, useRef } from 'react';

const key = 'review';
const opens = 5;
const days = 3;

type State = {
  /** When the app was first opened signed in, in milliseconds. */
  since: number;
  count: number;
  asked: boolean;
};

/**
 * Asks for a store rating once, after the app has been opened signed in five times over at least three days. It
 * waits for `calm` (alerts loaded and nothing firing): someone in the middle of an incident shouldn't be asked how
 * they like the app. The stores decide whether the prompt actually shows.
 */
export function useReviewPrompt(calm: boolean): void {
  const done = useRef(false);
  useEffect(() => {
    if (!calm || done.current) {
      return;
    }
    done.current = true;
    prompt().catch(() => undefined);
  }, [calm]);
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
