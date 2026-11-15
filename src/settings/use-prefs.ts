import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';
import { Alert } from 'react-native';

import { type BeepPrefs, loadPrefs, savePrefs } from '@/settings/prefs';

export const prefsQuery = {
  queryKey: ['prefs'],
  queryFn: loadPrefs,
};

/**
 * `prefs.beep` with optimistic updates, shared by every screen that shows it, so a snooze set from Home shows in
 * Settings and the other way round. A failed save restores what the server has.
 */
export function usePrefs() {
  const client = useQueryClient();
  const { data } = useQuery(prefsQuery);
  const prefs = data ?? null;

  const update = useCallback(
    (change: (current: BeepPrefs) => BeepPrefs): Promise<void> => {
      const current = client.getQueryData<BeepPrefs>(prefsQuery.queryKey);
      if (current === undefined) {
        return Promise.resolve();
      }
      const next = change(current);
      client.setQueryData(prefsQuery.queryKey, next);
      return savePrefs(next).then(
        () => undefined,
        (error: Error) => {
          Alert.alert('Couldn’t save your settings', error.message);
          client.invalidateQueries({ queryKey: prefsQuery.queryKey });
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
