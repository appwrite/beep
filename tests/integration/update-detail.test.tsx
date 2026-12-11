import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import UpdateDetail from '@/app/(app)/(tabs)/updates/[slug]';
import { updatesQuery } from '@/updates/api';
import { mockUpdates } from '@/updates/mock';

import { fakeServer } from '../support/server';

jest.mock('expo-router', () => ({ useLocalSearchParams: () => ({ slug: 'apns' }) }));
jest.mock('@/auth/session', () => ({ useSession: () => ({ user: { $id: 'ada' } }) }));
jest.mock('react-native-enriched-markdown', () => ({ EnrichedMarkdownText: () => null }));

const mockStored = new Map<string, string>();
jest.mock('expo-sqlite/kv-store', () => ({
  Storage: {
    getItemSync: (key: string) => mockStored.get(key) ?? null,
    setItemSync: (key: string, value: string) => mockStored.set(key, value),
  },
}));

it('opens a changelog push and marks only its entry seen', async () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(updatesQuery.queryKey, mockUpdates);
  const calls = fakeServer(({ method }) => ({
    body: method === 'PATCH' ? { slugs: ['apns'] } : { $id: 'ada', prefs: {} },
  }));
  function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  }
  await render(<UpdateDetail />, { wrapper: Wrapper });
  expect(await screen.findByText(mockUpdates.find((entry) => entry.slug === 'apns')!.title)).toBeTruthy();
  await waitFor(() => {
    expect(calls.filter((call) => call.method === 'PATCH').map((call) => call.body)).toEqual([
      { accountId: 'ada', slugs: ['apns'] },
    ]);
  });
  client.clear();
});
