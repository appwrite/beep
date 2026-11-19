import * as Notifications from 'expo-notifications';

import { forgetDevice, register, registerDevice } from '@/push/device';
import { registerUpdates } from '@/updates/push';

import { fakeServer } from '../support/server';

jest.mock('expo-secure-store', () => {
  const store = new Map<string, string>();
  return {
    getItemAsync: jest.fn(async (key: string) => store.get(key) ?? null),
    setItemAsync: jest.fn(async (key: string, value: string) => void store.set(key, value)),
    deleteItemAsync: jest.fn(async (key: string) => void store.delete(key)),
  };
});

// Product updates go to Beep's own project; these tests cover the console target.
jest.mock('@/updates/push', () => ({
  registerUpdates: jest.fn(async () => undefined),
  forgetUpdates: jest.fn(async () => undefined),
}));

jest.mock('expo-notifications', () => ({
  setNotificationHandler: jest.fn(),
  getPermissionsAsync: jest.fn(),
  requestPermissionsAsync: jest.fn(),
  getDevicePushTokenAsync: jest.fn(),
  setNotificationChannelAsync: jest.fn(),
  AndroidImportance: {},
  AndroidNotificationVisibility: {},
  AndroidAudioUsage: {},
  AndroidAudioContentType: {},
}));

const permissions = jest.mocked(Notifications.getPermissionsAsync);
const request = jest.mocked(Notifications.requestPermissionsAsync);
const token = jest.mocked(Notifications.getDevicePushTokenAsync);

function targets() {
  return fakeServer((call) => {
    if (call.method === 'POST' && call.path === '/account/targets/push') {
      return { status: 201, body: { $id: 'target-1' } };
    }
    if (call.method === 'PUT' && call.path === '/account/targets/target-1/push') {
      return { body: { $id: 'target-1' } };
    }
    return undefined;
  });
}

const methods = (calls: { method: string }[]) => calls.map((call) => call.method);

beforeEach(async () => {
  jest.clearAllMocks();
  await forgetDevice();
  token.mockResolvedValue({ type: 'fcm', data: 'device-token' } as never);
});

describe('register', () => {
  it('creates one target when registration and the rotation listener run together', async () => {
    const calls = targets();

    await Promise.all([register('device-token'), register('device-token')]);

    expect(methods(calls)).toEqual(['POST', 'PUT']);
    expect(registerUpdates).toHaveBeenCalledWith('device-token');
  });

  it('moves the existing target to a rotated token', async () => {
    const calls = targets();

    await register('first');
    await register('second');

    expect(calls[1]).toMatchObject({ method: 'PUT', body: { identifier: 'second' } });
  });

  it('registers afresh when the target went with an earlier session', async () => {
    let gone = false;
    const calls = fakeServer((call) => {
      if (call.method === 'POST') {
        return { status: 201, body: { $id: gone ? 'target-2' : 'target-1' } };
      }
      return undefined;
    });

    await register('first');
    gone = true;
    await register('second');

    expect(methods(calls)).toEqual(['POST', 'PUT', 'POST']);
  });

  it('runs the next registration after one fails', async () => {
    const calls = fakeServer((call) =>
      call.body && (call.body as { identifier: string }).identifier === 'bad'
        ? { status: 500, body: { message: 'Failed', code: 500 } }
        : { status: 201, body: { $id: 'target-1' } },
    );

    await expect(register('bad')).rejects.toThrow('Failed');
    await expect(register('good')).resolves.toBeUndefined();
    expect(calls).toHaveLength(2);
  });
});

describe('registerDevice', () => {
  it('asks when Android 13 reports denied before the first ask', async () => {
    targets();
    permissions.mockResolvedValue({ status: 'denied', canAskAgain: true } as never);
    request.mockResolvedValue({ status: 'granted' } as never);

    await expect(registerDevice()).resolves.toBe('granted');

    expect(request).toHaveBeenCalledTimes(1);
  });

  it('does not ask again or register once the person has refused', async () => {
    const calls = targets();
    permissions.mockResolvedValue({ status: 'denied', canAskAgain: false } as never);

    await expect(registerDevice()).resolves.toBe('denied');

    expect(request).not.toHaveBeenCalled();
    expect(calls).toEqual([]);
  });

  it('registers without asking when already granted', async () => {
    const calls = targets();
    permissions.mockResolvedValue({ status: 'granted', canAskAgain: true } as never);

    await registerDevice();

    expect(request).not.toHaveBeenCalled();
    expect(calls[0]).toMatchObject({ method: 'POST', body: { identifier: 'device-token' } });
  });
});
