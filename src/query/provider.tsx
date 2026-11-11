import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import { focusManager, QueryClient } from '@tanstack/react-query';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { Storage } from 'expo-sqlite/kv-store';
import { type ReactNode, useEffect } from 'react';
import { AppState } from 'react-native';

import { isForbidden } from '@/appwrite/client';

const day = 86_400_000;

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      // Has to outlive the persisted copy, or restored data is dropped before anything reads it.
      gcTime: day,
      retry: (failures, error) => !isForbidden(error) && failures < 2,
    },
  },
});

const persister = createAsyncStoragePersister({ storage: Storage, key: 'queries', throttleTime: 2_000 });

/** Keeps the last answers on disk, so the app opens on data with its age shown rather than on a spinner. */
export function QueryProvider({ children }: { children: ReactNode }) {
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => focusManager.setFocused(state === 'active'));
    return () => subscription.remove();
  }, []);
  return (
    <PersistQueryClientProvider client={queryClient} persistOptions={{ persister, maxAge: day, buster: '4' }}>
      {children}
    </PersistQueryClientProvider>
  );
}

/** Nothing one account read may survive into the next sign-in. */
export async function forgetQueries(): Promise<void> {
  queryClient.clear();
  await persister.removeClient();
}
