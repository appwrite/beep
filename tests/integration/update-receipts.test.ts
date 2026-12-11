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

  const calls = fakeServer(({ method, search }) => ({
    body: { slugs: method === 'PUT' ? ['push-entry'] : search.includes('ada') ? ['push-entry', 'browser-entry'] : [] },
  }));
  expect(await syncSeen('ben')).toEqual([]);
  expect(await syncSeen('ada')).toEqual(['push-entry']);
  expect(await syncSeen('ada')).toEqual(['push-entry', 'browser-entry']);
  expect(calls.map(({ method, path, body }) => ({ method, path, body }))).toEqual([
    { method: 'GET', path: '/account/changelog/seen', body: undefined },
    { method: 'PUT', path: '/account/changelog/seen', body: { accountId: 'ada', slugs: ['push-entry'] } },
    { method: 'GET', path: '/account/changelog/seen', body: undefined },
  ]);
});
