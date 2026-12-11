import { queueReceipts, syncReceipts } from '@/appwrite/receipts';

import { fakeServer } from '../support/server';

const mockStored = new Map<string, string>();
jest.mock('expo-sqlite/kv-store', () => ({
  Storage: {
    getItemSync: (key: string) => mockStored.get(key) ?? null,
    setItemSync: (key: string, value: string) => mockStored.set(key, value),
  },
}));

it('replays a push read under its own account and picks up a Console read on refresh', async () => {
  queueReceipts('changelog', 'ada', ['push-entry', 'push-entry']);
  fakeServer(() => ({ status: 503, body: { message: 'Unavailable' } }));
  await expect(syncReceipts('changelog', 'ada')).rejects.toThrow();

  let signedIn = 'ben';
  const calls = fakeServer(({ method }) => ({
    body:
      method === 'PATCH'
        ? { ids: ['push-entry'] }
        : {
            $id: signedIn,
            prefs:
              signedIn === 'ada'
                ? {
                    'console.receipts': {
                      anotherType: ['not-a-changelog'],
                      changelog: ['push-entry', 'browser-entry'],
                    },
                  }
                : {},
          },
  }));
  expect(await syncReceipts('changelog', 'ben')).toEqual([]);
  signedIn = 'ada';
  expect(await syncReceipts('changelog', 'ada')).toEqual(['push-entry']);
  expect(await syncReceipts('changelog', 'ada')).toEqual(['push-entry', 'browser-entry']);
  expect(calls.map(({ method, path, body }) => ({ method, path, body }))).toEqual([
    { method: 'GET', path: '/account', body: undefined },
    { method: 'PATCH', path: '/account/receipts/changelog', body: { accountId: 'ada', ids: ['push-entry'] } },
    { method: 'GET', path: '/account', body: undefined },
  ]);
  await expect(syncReceipts('changelog', 'ben')).rejects.toThrow('The signed-in account changed.');
});
