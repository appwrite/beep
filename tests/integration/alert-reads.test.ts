import * as Notifications from 'expo-notifications';

import { markAlertsRead, syncAlertReads } from '@/alerts/reads';
import { clearRead } from '@/push/tray';

import { fakeServer } from '../support/server';

const mockStored = new Map<string, string>();
jest.mock('expo-sqlite/kv-store', () => ({
  Storage: {
    getItemSync: (key: string) => mockStored.get(key) ?? null,
    setItemSync: (key: string, value: string) => mockStored.set(key, value),
  },
}));

jest.mock('expo-notifications', () => ({
  getPresentedNotificationsAsync: jest.fn(async () => []),
  dismissNotificationAsync: jest.fn(async () => undefined),
}));

const equal = (attribute: string, values: unknown[]) => JSON.stringify({ method: 'equal', attribute, values });

/** A notification on show, shaped as the APNs push expo-notifications hands over. */
function shown(identifier: string, data: Record<string, unknown>) {
  return { date: 0, request: { identifier, content: { data: {} }, trigger: { type: 'push', payload: { data } } } };
}

const alertPush = (alertId: string, extra: Record<string, unknown> = {}) => ({
  type: 'alert',
  status: 'resolved',
  alertId,
  organizationId: 'acme',
  ...extra,
});

beforeEach(() => {
  mockStored.clear();
  jest.clearAllMocks();
});

it('keeps an alert read offline and sends it with the next one', async () => {
  fakeServer(() => ({ status: 503, body: { message: 'Unavailable' } }));
  await expect(markAlertsRead('ada', ['first'])).rejects.toThrow();

  const calls = fakeServer(() => ({ body: { notifications: [], total: 0 } }));
  await markAlertsRead('ada', ['second', 'first']);
  await syncAlertReads('ada');

  // One request with both, then nothing waits. Another account's reads are its own.
  expect(calls.map(({ method, path, body }) => ({ method, path, body }))).toEqual([
    {
      method: 'PATCH',
      path: '/notifications',
      body: { read: true, queries: [equal('subjectType', ['alerts']), equal('subjectId', ['first', 'second'])] },
    },
  ]);
  await syncAlertReads('ben');
  expect(calls).toHaveLength(1);
});

it('clears pushes for alerts and updates read elsewhere, and leaves the rest', async () => {
  jest.mocked(Notifications.getPresentedNotificationsAsync).mockResolvedValueOnce([
    shown('read-in-console', alertPush('alert-read')),
    shown('still-unread', alertPush('alert-unread')),
    // Beep's own report of what a button did offers Undo, so it stays.
    shown('report', alertPush('alert-read', { outcome: 'acknowledged' })),
    shown('update-read', { type: 'changelog', slug: '2026-12-17' }),
    shown('update-unread', { type: 'changelog', slug: '2026-12-18' }),
  ] as unknown as Notifications.Notification[]);
  const calls = fakeServer(({ method, path }) =>
    method === 'GET' && path === '/notifications'
      ? { body: { notifications: [{ subjectId: 'alert-read' }], total: 0 } }
      : method === 'GET' && path === '/account'
        ? { body: { $id: 'ada', prefs: { 'console.receipts': { changelog: ['2026-12-17'] } } } }
        : undefined,
  );

  await clearRead('ada');

  const inbox = calls.find(({ path }) => path === '/notifications');
  const search = new URLSearchParams(inbox?.search);
  expect([0, 1, 2, 3].map((index) => search.get(`queries[${index}]`))).toEqual([
    equal('subjectType', ['alerts']),
    equal('subjectId', ['alert-read', 'alert-unread']),
    equal('read', [true]),
    JSON.stringify({ method: 'limit', values: [100] }),
  ]);
  expect(
    jest
      .mocked(Notifications.dismissNotificationAsync)
      .mock.calls.map(([id]) => id)
      .sort(),
  ).toEqual(['read-in-console', 'update-read']);
});

it('asks the server nothing when no push is showing', async () => {
  const calls = fakeServer(() => undefined);
  await clearRead('ada');
  expect(calls).toHaveLength(0);
});
