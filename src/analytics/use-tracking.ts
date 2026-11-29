import { useSegments } from 'expo-router';
import { useEffect } from 'react';

import { trackScreen } from '@/analytics/tracker';

/** `['(app)', '(tabs)', 'projects', '[id]']` becomes `/projects/:id`: groups aren't screens, and IDs stay out. */
export function routeOf(segments: readonly string[]): string {
  const parts = segments
    .filter((segment) => !segment.startsWith('('))
    .map((segment) => segment.replace(/^\[(?:\.\.\.)?(.+)\]$/, ':$1'));
  return `/${parts.join('/')}`;
}

/** Reports each screen as it shows. The SDK's tracker reports the app leaving and returning. */
export function useTracking(ready: boolean): void {
  const route = routeOf(useSegments());

  useEffect(() => {
    if (ready) {
      trackScreen(route);
    }
  }, [ready, route]);
}
