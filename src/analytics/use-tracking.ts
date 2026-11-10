import { useSegments } from 'expo-router';
import { useEffect } from 'react';
import { AppState } from 'react-native';

import { track, trackScreen } from '@/analytics/tracker';

/** `['(app)', '(tabs)', 'projects', '[id]']` becomes `/projects/:id`: groups aren't screens, and IDs stay out. */
export function routeOf(segments: readonly string[]): string {
  const parts = segments
    .filter((segment) => !segment.startsWith('('))
    .map((segment) => segment.replace(/^\[(?:\.\.\.)?(.+)\]$/, ':$1'));
  return `/${parts.join('/')}`;
}

/**
 * Reports each screen as it shows, and when the app leaves and returns. Time in the foreground rides on
 * `app_backgrounded` as the seconds since the last report, which is where the Flutter SDK sends it.
 */
export function useTracking(ready: boolean): void {
  const route = routeOf(useSegments());

  useEffect(() => {
    if (ready) {
      trackScreen(route);
    }
  }, [ready, route]);

  useEffect(() => {
    let since: number | null = Date.now();
    // Whole seconds are sent, so the remainder carries over rather than being lost on every short visit.
    let carry = 0;
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'background' && since !== null) {
        const elapsed = carry + Date.now() - since;
        const seconds = Math.floor(elapsed / 1000);
        carry = elapsed - seconds * 1000;
        since = null;
        track('app_backgrounded', { engagementTime: seconds > 0 ? seconds : undefined, interactive: false });
      } else if (state === 'active' && since === null) {
        // `inactive` (the app switcher, a system sheet) never set `since` to null, so that time still counts.
        since = Date.now();
        track('app_foregrounded', { interactive: false });
      }
    });
    return () => subscription.remove();
  }, []);
}
