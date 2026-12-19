import type { Notification } from 'expo-notifications';

import { readData, readNotification, readPush, readReadPush, readTaskData } from '@/push/payload';

const data = {
  type: 'alert',
  status: 'firing',
  severity: 'error',
  alertId: 'alert-1',
  monitorId: 'monitor-1',
  organizationId: 'organization-1',
  projectId: 'project-1',
  url: 'https://cloud.appwrite.io/console',
  unsubscribeToken: 'token',
};

function notification(trigger: unknown, content: unknown = {}): Notification {
  return { request: { trigger, content: { data: content } } } as unknown as Notification;
}

describe('readPush', () => {
  it('reads APNs data from the push trigger', () => {
    expect(readPush(notification({ type: 'push', payload: { data } }))?.alertId).toBe('alert-1');
  });

  it('reads FCM data from the remote message', () => {
    expect(readPush(notification({ type: 'push', remoteMessage: { data } }))?.alertId).toBe('alert-1');
  });

  it('reads the flat data a real FCM tap delivers, beside Google fields', () => {
    const flat = { ...data, 'google.message_id': '1', from: '2', collapse_key: 'io.appwrite.beep' };
    const push = readPush(notification({ type: 'push', channelId: 'critical' }, flat));
    expect(push).toEqual(data);
  });

  it('reads a local notification with no push trigger', () => {
    expect(readPush(notification(null, data))?.alertId).toBe('alert-1');
  });

  it('reads the JSON a background task on Android gets for a notification Beep posted', () => {
    const serialized = {
      request: { trigger: null, content: { dataString: JSON.stringify({ ...data, outcome: 'muted' }) } },
    } as unknown as Notification;
    expect(readPush(serialized)).toEqual({ ...data, outcome: 'muted' });
  });

  it('keeps only outcomes Beep posts', () => {
    expect(readPush(notification(null, { ...data, outcome: 'acknowledged' }))?.outcome).toBe('acknowledged');
    expect(readPush(notification(null, { ...data, outcome: 'other' }))).toEqual(data);
  });

  it('treats anything but resolved as firing', () => {
    expect(readPush(notification(null, { ...data, status: 'resolved' }))?.status).toBe('resolved');
    expect(readPush(notification(null, { ...data, status: 'other' }))?.status).toBe('firing');
  });

  it('fills missing fields with empty strings and the default severity', () => {
    expect(readPush(notification(null, { type: 'alert', alertId: 'alert-1' }))?.unsubscribeToken).toBe('');
    expect(readPush(notification(null, { type: 'alert', alertId: 'alert-1' }))?.severity).toBe('warning');
    expect(readPush(notification(null, { ...data, severity: 'other' }))?.severity).toBe('warning');
  });

  it.each([
    ['another type', { ...data, type: 'other' }],
    ['no alert ID', { ...data, alertId: '' }],
    ['a numeric alert ID', { ...data, alertId: 1 }],
  ])('ignores %s', (_, content) => {
    expect(readPush(notification(null, content))).toBeNull();
  });
});

describe('readNotification', () => {
  it('keeps the Messaging message ID of a changelog push', () => {
    const changelog = { type: 'changelog', slug: '2026-11-19', messageId: 'message-1' };
    expect(readNotification(notification({ type: 'push', payload: { data: changelog } }))).toEqual(changelog);
    expect(readNotification(notification(null, { ...changelog, messageId: '' }))).toEqual({
      type: 'changelog',
      slug: '2026-11-19',
    });
  });
});

describe('readReadPush', () => {
  const read = { type: 'read', alertIds: 'alert-1,,alert-2' };

  it('reads the alert IDs a read push names, wherever the platform put them', () => {
    const expected = { type: 'read', alertIds: ['alert-1', 'alert-2'] };
    expect(readReadPush(readData(notification({ type: 'push', payload: { data: read } })))).toEqual(expected);
    expect(readReadPush(readData(notification({ type: 'push', remoteMessage: { data: read } })))).toEqual(expected);
    // The background task: nested beside `aps` on iOS, flat with `dataString` on Android.
    expect(readReadPush(readTaskData({ aps: {}, data: { data: read, dataString: null } }))).toEqual(expected);
    expect(readReadPush(readTaskData({ data: { ...read, dataString: null } }))).toEqual(expected);
  });

  it('leaves other pushes to their own readers', () => {
    expect(readReadPush(readData(notification(null, data)))).toBeNull();
    expect(readReadPush({ type: 'read' })).toBeNull();
    expect(readNotification(notification(null, read))).toBeNull();
  });
});
