import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect } from 'react';
import { Alert } from 'react-native';

import { type BeepPrefs, changePrefs, loadPrefs } from '@/settings/prefs';

/** The last load failure an alert has told the person about. */
let reported: Error | null = null;

export const prefsQuery = {
  queryKey: ['prefs'],
  queryFn: loadPrefs,
};

/**
 * `prefs.beep` with optimistic updates, shared by every screen that shows it, so a snooze set from Home shows in
 * Settings and the other way round. The save applies the change to the server's latest copy, so it keeps what another
 * device changed since this one loaded, and the cache takes what was saved. A failed save restores what the server has.
 */
export function usePrefs() {
  const client = useQueryClient();
  const { data, error } = useQuery(prefsQuery);
  const prefs = data ?? null;

  useEffect(() => {
    // Every screen showing prefs shares this query, so the first to see a failure says so, once.
    if (error !== null && error !== reported) {
      reported = error;
      Alert.alert('Couldn’t load your settings', error.message);
    }
  }, [error]);

  const update = useCallback(
    /** Resolves to whether the change was saved. */
    (change: (current: BeepPrefs) => BeepPrefs): Promise<boolean> => {
      const current = client.getQueryData<BeepPrefs>(prefsQuery.queryKey);
      if (current === undefined) {
        return Promise.resolve(false);
      }
      client.setQueryData(prefsQuery.queryKey, change(current));
      return changePrefs(change).then(
        (saved) => {
          client.setQueryData(prefsQuery.queryKey, saved);
          return true;
        },
        (failure: Error) => {
          Alert.alert('Couldn’t save your settings', failure.message);
          client.invalidateQueries({ queryKey: prefsQuery.queryKey });
          return false;
        },
      );
    },
    [client],
  );

  return { prefs, update };
}

/** Adds or removes an ID from a muted list. */
export function toggle(ids: string[], id: string, muted: boolean): string[] {
  const rest = ids.filter((entry) => entry !== id);
  return muted ? [...rest, id] : rest;
}

/**
 * Applies the mutes and unmutes that turned `before` into `after` to `current`, the server's latest list, so a mute
 * another device saved meanwhile stays.
 */
export function rebase(current: string[], before: string[], after: string[]): string[] {
  const muted = after.filter((id) => !before.includes(id));
  const unmuted = before.filter((id) => !after.includes(id));
  return [...current.filter((id) => !muted.includes(id) && !unmuted.includes(id)), ...muted];
}
