import { render, screen, waitFor } from '@testing-library/react-native';

import UpdateDetail from '@/app/(app)/(tabs)/updates/[slug]';
import { updatesQuery } from '@/updates/api';
import { mockUpdates } from '@/updates/mock';

import { client, Queries } from '../support/queries';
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
  client.setQueryData(updatesQuery.queryKey, mockUpdates);
  const calls = fakeServer(({ method }) => ({
    body: method === 'PATCH' ? { ids: ['apns'] } : { $id: 'ada', prefs: {} },
  }));
  await render(<UpdateDetail />, { wrapper: Queries });
  expect(await screen.findByText(mockUpdates.find((entry) => entry.slug === 'apns')!.title)).toBeTruthy();
  await waitFor(() => {
    expect(calls.filter((call) => call.method === 'PATCH').map((call) => call.body)).toEqual([
      { accountId: 'ada', ids: ['apns'] },
    ]);
  });
});
