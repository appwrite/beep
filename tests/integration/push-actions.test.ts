import * as Notifications from 'expo-notifications';

import { alertQuery } from '@/alerts/queries';
import { client } from '@/appwrite/client';
import { alertName, handleAction, registerCategories } from '@/push/actions';
import { actions, categories } from '@/push/categories';
import { queryClient } from '@/query/provider';

import { alert } from '../support/alert';
import { fakeServer } from '../support/server';

jest.mock('expo-notifications', () => ({
  DEFAULT_ACTION_IDENTIFIER: 'expo.modules.notifications.actions.DEFAULT',
  setNotificationCategoryAsync: jest.fn(async () => ({})),
  setNotificationChannelAsync: jest.fn(async () => null),
  dismissNotificationAsync: jest.fn(async () => undefined),
  scheduleNotificationAsync: jest.fn(async () => 'posted'),
  cancelScheduledNotificationAsync: jest.fn(async () => undefined),
  AndroidImportance: { HIGH: 4, MAX: 5, LOW: 2 },
  AndroidNotificationVisibility: { PUBLIC: 1, PRIVATE: 0 },
  AndroidAudioUsage: { ALARM: 4 },
  AndroidAudioContentType: { SONIFICATION: 4 },
  SchedulableTriggerInputTypes: { DATE: 'date' },
}));

// Kept in memory, as each test starts a fresh install.
let mockStored: Record<string, string> = {};
jest.mock('expo-sqlite/kv-store', () => ({
  Storage: {
    getItemSync: (key: string) => mockStored[key] ?? null,
    setItemSync: (key: string, value: string) => {
      mockStored[key] = value;
    },
  },
}));

// An OAuth sign-in's session, kept where the app saves it.
let mockSecret: string | null = null;
jest.mock('expo-secure-store', () => ({ getItemAsync: jest.fn(async () => mockSecret) }));

const push = {
  type: 'alert',
  status: 'firing',
  severity: 'critical',
  alertId: 'alert-1',
  monitorId: 'monitor-1',
  organizationId: 'acme',
  projectId: 'project-1',
  url: 'https://cloud.appwrite.io/console',
  unsubscribeToken: 'push-token',
};

let sequence = 0;

/** A press on one of a push's buttons, shaped as the APNs push expo-notifications hands over. */
function press(action: string, data: Record<string, unknown> = push, identifier = `push-${++sequence}`) {
  return {
    actionIdentifier: action,
    notification: {
      date: 0,
      request: {
        identifier,
        content: {
          title: '[Critical] Egress spike on storefront-prod',
          body: '6.2 GB > 5 GB · storefront-prod',
          data: {},
        },
        trigger: { type: 'push', payload: { data } },
      },
    },
  } as unknown as Notifications.NotificationResponse;
}

const posted = () => jest.mocked(Notifications.scheduleNotificationAsync).mock.calls.map(([request]) => request);

beforeEach(() => {
  mockStored = {};
  mockSecret = null;
  client.setSession('');
  jest.clearAllMocks();
});

describe('push buttons', () => {
  it('registers each notification’s buttons, with no snooze or mute on a critical push', async () => {
    await registerCategories();
    const calls = jest.mocked(Notifications.setNotificationCategoryAsync).mock.calls;
    const buttons = (category: string) =>
      calls.find(([identifier]) => identifier === category)?.[1].map((action) => action.identifier);
    expect(buttons(categories.firing)).toEqual(['acknowledge', 'snooze', 'mute']);
    expect(buttons(categories.critical)).toEqual(['acknowledge', 'open']);
    expect(buttons(categories.resolved)).toEqual(['mute']);
    expect(buttons(categories.acknowledged)).toEqual(['undo']);
    expect(buttons(categories.snoozed)).toEqual(['resume', 'extend']);
    expect(buttons(categories.muted)).toEqual(['unmute']);
    expect(buttons(categories.failed)).toEqual(['retry']);
    expect(buttons(categories.snoozeEnded)).toEqual(['again']);
    // Muting stops email too and is undone only in the app, so the lock screen asks to unlock first.
    const mute = calls[0][1].find((action) => action.identifier === 'mute');
    expect(mute?.options).toMatchObject({ isDestructive: true, isAuthenticationRequired: true });
  });

  it('acknowledges the alert for the team and replaces the push with what happened', async () => {
    const calls = fakeServer((call) =>
      call.method === 'PATCH' && call.path === '/organizations/acme/alerts/alert-1'
        ? { body: alert({ acknowledgedAt: '2026-11-17T12:00:00.000+00:00', acknowledgedByName: 'Ada' }) }
        : undefined,
    );

    await handleAction(press(actions.acknowledge, push, 'push-a'));

    expect(calls).toEqual([expect.objectContaining({ method: 'PATCH', body: { acknowledged: true } })]);
    expect(Notifications.dismissNotificationAsync).toHaveBeenCalledWith('push-a');
    expect(posted()).toEqual([
      expect.objectContaining({
        content: expect.objectContaining({
          title: 'Acknowledged: Egress spike',
          categoryIdentifier: categories.acknowledged,
          data: expect.objectContaining({
            alertId: 'alert-1',
            outcome: 'acknowledged',
            acknowledgedAt: '2026-11-17T12:00:00.000+00:00',
          }),
        }),
      }),
    ]);
  });

  it('refreshes an open alert after acknowledging, and says its escalation stopped', async () => {
    fakeServer(() => ({ body: alert({ acknowledgedAt: '2026-11-17T12:00:00.000+00:00', escalationId: 'on-call' }) }));
    const key = alertQuery('acme', 'alert-1').queryKey;
    queryClient.setQueryData(
      key,
      alert({ acknowledgedAt: null, escalationId: 'on-call', escalatesAt: '2026-11-17T12:10:00.000+00:00' }),
    );

    await handleAction(press(actions.acknowledge));

    expect(queryClient.getQueryState(key)?.isInvalidated).toBe(true);
    expect(posted()[0].content.body).toBe(
      'Your team sees that you have it, and its escalation stopped. It keeps firing until its usage recovers.',
    );
    queryClient.clear();
  });

  it('runs a press once, however many times it is delivered', async () => {
    const calls = fakeServer(() => ({ body: alert({}) }));
    const response = press(actions.acknowledge);

    await Promise.all([handleAction(response), handleAction(response)]);
    await handleAction(response);

    expect(calls).toHaveLength(1);
  });

  it('snoozes the organization for an hour, keeping the rest of the prefs', async () => {
    const before = Date.now();
    const calls = fakeServer((call) => {
      if (call.path === '/account/prefs' && call.method === 'GET') {
        return { body: { theme: 'dark', beep: { mutedProjectIds: ['other'], snoozes: {} } } };
      }
      return call.path === '/account/prefs' ? { body: {} } : undefined;
    });

    await handleAction(press(actions.snooze));

    const saved = calls.find((call) => call.method === 'PATCH')?.body as {
      prefs: { theme: string; beep: { mutedProjectIds: string[]; snoozes: Record<string, string> } };
    };
    expect(saved.prefs.theme).toBe('dark');
    expect(saved.prefs.beep.mutedProjectIds).toEqual(['other']);
    const until = Date.parse(saved.prefs.beep.snoozes.acme);
    expect(until - before).toBeGreaterThanOrEqual(60 * 60_000);
    expect(until - before).toBeLessThan(61 * 60_000);
    const titles = posted().map((request) => request.content.title);
    // The reminder that the snooze ended, then what the button did.
    expect(titles).toEqual(['Notifications are back on', expect.stringMatching(/^Notifications snoozed until /)]);
  });

  it('mutes the monitor with the push’s token', async () => {
    const calls = fakeServer((call) => (call.path === '/console/alerts/unsubscribe' ? { body: {} } : undefined));

    await handleAction(press(actions.mute));

    expect(calls).toEqual([
      expect.objectContaining({ method: 'POST', body: { token: 'push-token', scope: 'monitor' } }),
    ]);
    expect(posted()[0].content).toMatchObject({
      title: 'Muted: Egress spike on storefront-prod',
      categoryIdentifier: categories.muted,
      data: { outcome: 'muted', name: 'Egress spike on storefront-prod' },
    });
  });

  it('undoes its own acknowledgement from the notification that said so', async () => {
    const at = '2026-11-17T12:00:00.000+00:00';
    const calls = fakeServer((call) =>
      call.method === 'GET'
        ? { body: alert({ acknowledgedAt: at }) }
        : { body: alert({ acknowledgedAt: null, escalationId: 'on-call' }) },
    );

    await handleAction(press(actions.undo, { ...push, outcome: 'acknowledged', acknowledgedAt: at }, 'report-a'));

    expect(calls.map((call) => call.method)).toEqual(['GET', 'PATCH']);
    expect(calls[1].body).toEqual({ acknowledged: false });
    expect(Notifications.dismissNotificationAsync).toHaveBeenCalledWith('report-a');
    expect(posted()[0].content).toMatchObject({
      title: 'Acknowledgement undone: Egress spike',
      body: 'Your team no longer sees that you have it, and its escalation goes on.',
      data: { outcome: 'unacknowledged' },
    });
  });

  it('leaves an acknowledgement someone made since alone', async () => {
    const calls = fakeServer(() => ({
      body: alert({ acknowledgedAt: '2026-11-17T12:05:00.000+00:00', acknowledgedByName: 'Ada' }),
    }));

    await handleAction(
      press(actions.undo, { ...push, outcome: 'acknowledged', acknowledgedAt: '2026-11-17T12:00:00.000+00:00' }),
    );

    expect(calls.map((call) => call.method)).toEqual(['GET']);
    expect(posted()[0].content.title).toBe('Ada has Egress spike');
  });

  it('unmutes the monitor from the notification that said it was muted', async () => {
    const calls = fakeServer(() => ({ body: {} }));

    await handleAction(press(actions.unmute, { ...push, outcome: 'muted', name: 'Egress spike on storefront-prod' }));

    expect(calls).toEqual([
      expect.objectContaining({ method: 'DELETE', body: { token: 'push-token', scope: 'monitor' } }),
    ]);
    expect(posted()[0].content).toMatchObject({
      title: 'Unmuted: Egress spike on storefront-prod',
      data: { outcome: 'unmuted' },
    });
  });

  it('ends the snooze from the notification that said it started', async () => {
    const calls = fakeServer((call) =>
      call.method === 'GET'
        ? { body: { beep: { mutedProjectIds: [], snoozes: { acme: '2999-01-01T00:00:00.000Z' } } } }
        : { body: {} },
    );

    await handleAction(press(actions.resume, { ...push, outcome: 'snoozed' }));

    const saved = calls.find((call) => call.method === 'PATCH')?.body as {
      prefs: { beep: { snoozes: Record<string, string> } };
    };
    expect(saved.prefs.beep.snoozes).toEqual({});
    expect(Notifications.cancelScheduledNotificationAsync).toHaveBeenCalledWith('snooze-end:acme');
    expect(posted()[0].content).toMatchObject({ title: 'Notifications are back on', data: { outcome: 'resumed' } });
  });

  it('offers Try again after a dropped connection, and runs the button that failed', async () => {
    let online = false;
    const calls = fakeServer(() => {
      if (!online) {
        throw new TypeError('Network request failed');
      }
      return { body: alert({ acknowledgedAt: '2026-11-17T12:00:00.000+00:00' }) };
    });

    await handleAction(press(actions.acknowledge));
    const failed = posted()[0].content;
    expect(failed).toMatchObject({
      title: 'Couldn’t acknowledge',
      categoryIdentifier: categories.failed,
      data: { outcome: 'failed', action: 'acknowledge' },
    });

    online = true;
    await handleAction(press(actions.retry, failed.data as Record<string, unknown>));

    expect(calls.at(-1)).toEqual(expect.objectContaining({ method: 'PATCH', body: { acknowledged: true } }));
    expect(posted()[1].content).toMatchObject({
      title: 'Acknowledged: Egress spike',
      data: { outcome: 'acknowledged' },
    });
  });

  it('says when the alert resolved before the press reached the server', async () => {
    fakeServer(() => ({
      status: 400,
      body: { message: 'Alert resolved', code: 400, type: 'alert_resolved' },
    }));

    await handleAction(press(actions.acknowledge));

    expect(posted()[0].content).toMatchObject({
      title: 'Egress spike on storefront-prod has resolved',
      data: { outcome: 'failed' },
    });
  });

  it('says when the person’s role can’t acknowledge', async () => {
    fakeServer(() => ({ status: 401, body: { message: 'No', code: 401, type: 'user_unauthorized' } }));

    await handleAction(press(actions.acknowledge));

    expect(posted()[0].content).toMatchObject({
      title: 'Couldn’t acknowledge',
      body: 'Your role can’t change this alert. Ask an owner or developer.',
    });
    expect(posted()[0].content).not.toHaveProperty('categoryIdentifier');
  });

  it('asks to sign in again when the session has gone', async () => {
    fakeServer(() => ({
      status: 401,
      body: { message: 'Missing scope', code: 401, type: 'general_unauthorized_scope' },
    }));

    await handleAction(press(actions.mute));

    expect(posted()[0].content).toMatchObject({
      title: 'Couldn’t mute the monitor',
      body: 'Sign in to Beep again, then try from the alert.',
    });
  });

  it('sends an OAuth sign-in’s saved session when no screen has loaded it', async () => {
    mockSecret = 'oauth-secret';
    const calls = fakeServer(() => ({ body: alert({ acknowledgedAt: '2026-11-17T12:00:00.000+00:00' }) }));

    await handleAction(press(actions.acknowledge));

    expect(calls[0].headers['x-appwrite-session']).toBe('oauth-secret');
    expect(posted()[0].content.title).toBe('Acknowledged: Egress spike');
  });

  it('leaves taps, other notifications and its own reports alone', async () => {
    const calls = fakeServer(() => ({ body: alert({}) }));

    await handleAction(press(Notifications.DEFAULT_ACTION_IDENTIFIER));
    await handleAction(press(actions.acknowledge, { type: 'snooze' }));
    await handleAction(press(actions.acknowledge, { ...push, outcome: 'acknowledged' }));
    // The way back runs only on the notification that said what a button did.
    await handleAction(press(actions.undo, push));

    expect(calls).toHaveLength(0);
    expect(posted()).toHaveLength(0);
  });
});

describe('alertName', () => {
  it('reads the monitor’s name from the push’s title', () => {
    expect(alertName('[Warning] Requests spike on Pulse')).toBe('Requests spike on Pulse');
    expect(alertName('[Resolved] Requests spike on Pulse')).toBe('Requests spike on Pulse');
    // Servers from before the severity led the title.
    expect(alertName('Firing: Egress spike')).toBe('Egress spike');
    expect(alertName('Resolved: Budget, 75% used')).toBe('Budget, 75% used');
    expect(alertName(null)).toBe('The alert');
  });
});
