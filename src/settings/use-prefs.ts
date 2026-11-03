import { useCallback, useEffect, useState } from 'react';
import { Alert } from 'react-native';

import { type BeepPrefs, loadPrefs, savePrefs } from '@/settings/prefs';

/** `prefs.beep` with optimistic updates; a failed save restores what the server has. */
export function usePrefs() {
  const [prefs, setPrefs] = useState<BeepPrefs | null>(null);

  useEffect(() => {
    loadPrefs().then(setPrefs, (error: Error) => Alert.alert('Couldn’t load your settings', error.message));
  }, []);

  const update = useCallback(
    (change: (current: BeepPrefs) => BeepPrefs) => {
      if (prefs === null) {
        return;
      }
      const next = change(prefs);
      setPrefs(next);
      savePrefs(next).catch((error: Error) => {
        Alert.alert('Couldn’t save your settings', error.message);
        loadPrefs().then(setPrefs, () => setPrefs(prefs));
      });
    },
    [prefs],
  );

  return { prefs, update };
}

/** Adds or removes an ID from a muted list. */
export function toggle(ids: string[], id: string, muted: boolean): string[] {
  const rest = ids.filter((entry) => entry !== id);
  return muted ? [...rest, id] : rest;
}
