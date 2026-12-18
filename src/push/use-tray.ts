import { useEffect } from 'react';
import { AppState } from 'react-native';

import { useSession } from '@/auth/session';
import { clearRead } from '@/push/tray';

/** While signed in: clears pushes for what was read elsewhere, on launch and on every return to the foreground. */
export function useTray() {
  const accountId = useSession().user?.$id;
  useEffect(() => {
    if (accountId === undefined) {
      return;
    }
    const clear = () =>
      clearRead(accountId).catch((error: Error) => console.warn('Clearing read pushes failed:', error.message));
    void clear();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        void clear();
      }
    });
    return () => subscription.remove();
  }, [accountId]);
}
