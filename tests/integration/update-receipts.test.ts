import { queueSeen, syncSeen } from '@/updates/receipts';

import { fakeServer } from '../support/server';

const mockStored = new Map<string, string>();
jest.mock('expo-sqlite/kv-store', () => ({
  Storage: {
    getItemSync: (key: string) => mockStored.get(key) ?? null,
    setItemSync: (key: string, value: string) => mockStored.set(key, value),
  },
}));

it('replays a push read under its own account and picks up a Console read on refresh', async () => {
  queueSeen('ada', ['push-entry', 'push-entry']);
  fakeServer(() => ({ status: 503, body: { message: 'Unavailable' } }));
  await expect(syncSeen('ada')).rejects.toThrow();

  let signedIn = 'ben';
  const calls = fakeServer(({ method }) => ({
    body:
      method === 'PATCH'
        ? { slugs: ['push-entry'] }
        : {
            $id: signedIn,
            prefs: signedIn === 'ada' ? { 'console.changelog.seen': ['push-entry', 'browser-entry'] } : {},
          },
  }));
  expect(await syncSeen('ben')).toEqual([]);
  signedIn = 'ada';
  expect(await syncSeen('ada')).toEqual(['push-entry']);
  expect(await syncSeen('ada')).toEqual(['push-entry', 'browser-entry']);
  expect(calls.map(({ method, path, body }) => ({ method, path, body }))).toEqual([
    { method: 'GET', path: '/account', body: undefined },
    { method: 'PATCH', path: '/account/changelog/receipts', body: { accountId: 'ada', slugs: ['push-entry'] } },
    { method: 'GET', path: '/account', body: undefined },
  ]);
  await expect(syncSeen('ben')).rejects.toThrow('The signed-in account changed.');
});
