import * as StoreReview from 'expo-store-review';
import { Storage } from 'expo-sqlite/kv-store';
import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { type Alert } from '@/alerts/model';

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
  data: Alert[] | undefined;
  fetching: boolean;
  failed: boolean;
};

/**
 * Asks for a store rating once, after the app has been opened signed in five times over at least three days. Each
 * launch or return to the foreground counts once a read of the alerts from the server has finished since then and
 * nothing is firing, acknowledged or not: cached alerts may be a day old, and someone in the middle of an incident
 * shouldn't be asked how they like the app. The stores decide whether the prompt actually shows.
 */
export function useReviewPrompt({ data, fetching, failed }: Alerts): void {
  const [opened, setOpened] = useState(Date.now);
  const [fresh, setFresh] = useState(0);
  const wasFetching = useRef(fetching);
  const counted = useRef(0);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => state === 'active' && setOpened(Date.now()));
    return () => subscription.remove();
  }, []);

  // Only a server read that finishes counts: an optimistic write to the cache doesn't say what's firing now.
  useEffect(() => {
    if (wasFetching.current && !fetching && !failed) {
      setFresh(Date.now());
    }
    wasFetching.current = fetching;
  }, [fetching, failed]);

  const calm = data !== undefined && !data.some((alert) => alert.status === 'firing');
  useEffect(() => {
    if (!calm || fresh < opened || counted.current === opened) {
      return;
    }
    counted.current = opened;
    prompt().catch(() => undefined);
  }, [calm, fresh, opened]);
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
