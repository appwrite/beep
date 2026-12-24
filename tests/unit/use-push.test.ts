import type { Notification } from 'expo-notifications';
import { router } from 'expo-router';

import { openConsole } from '@/appwrite/client';
import { open } from '@/push/use-push';

jest.mock('expo-notifications', () => ({ clearLastNotificationResponse: jest.fn() }));
jest.mock('expo-router', () => ({
  router: { canDismiss: jest.fn(() => false), dismissAll: jest.fn(), navigate: jest.fn() },
}));
jest.mock('@/appwrite/client', () => ({ openConsole: jest.fn(async () => undefined) }));
jest.mock('@/analytics/tracker', () => ({ track: jest.fn() }));
jest.mock('@/query/provider', () => ({ queryClient: { invalidateQueries: jest.fn() } }));
jest.mock('@/push/actions', () => ({}));
jest.mock('@/push/device', () => ({}));
jest.mock('@/push/handoff', () => ({}));
jest.mock('@/push/tray', () => ({}));

function notification(data: Record<string, unknown>): Notification {
  return { request: { trigger: null, content: { data } } } as unknown as Notification;
}

describe('opening a tapped push', () => {
  it('opens a billing push’s Console page in the browser', () => {
    const url = 'https://appwrite.io/organizations/organization-1/settings/billing';
    open(notification({ type: 'billing', organizationId: 'organization-1', url }));
    expect(openConsole).toHaveBeenCalledWith(url);
    expect(router.navigate).not.toHaveBeenCalled();
  });
});
