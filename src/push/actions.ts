import * as Notifications from 'expo-notifications';
import { Storage } from 'expo-sqlite/kv-store';
import { Platform } from 'react-native';
import { AppwriteException } from 'react-native-appwrite';

import { acknowledgeAlert, muteMonitor } from '@/alerts/api';
import { refreshAlerts } from '@/alerts/queries';
import { track } from '@/analytics/tracker';
import { loadSession } from '@/auth/stored';
import { channels, createChannels } from '@/push/channels';
import { type AlertPush, type Outcome, readPush } from '@/push/payload';
import { queryClient } from '@/query/provider';
import { changePrefs, withSnooze } from '@/settings/prefs';
import { formatUntil, scheduleReminder } from '@/settings/snooze';

/**
 * The buttons an alert push shows when it's long-pressed (iOS) or expanded (Android). iOS reads the category the
 * notification service extension sets from the push's status; on Android the app's presentation delegate adds it.
 * Identifiers can't hold `:` or `-`.
 */
export const categories = { firing: 'alert_firing', resolved: 'alert_resolved' } as const;

export const actions = { acknowledge: 'acknowledge', snooze: 'snooze', mute: 'mute' } as const;

type Action = (typeof actions)[keyof typeof actions];

/** A push's snooze has one length, so it's one tap; the snooze sheet offers the others. */
export const pushSnooze = { minutes: 60, label: 'Snooze 1 hour' };

/**
 * Acknowledging is shared and undoable, and snoozing is personal and ends by itself, so both work from the lock
 * screen. Muting stops email too and is undone only in the app, so it asks to unlock.
 */
export async function registerCategories(): Promise<void> {
  const background = { opensAppToForeground: false, isDestructive: false, isAuthenticationRequired: false };
  const mute = {
    identifier: actions.mute,
    buttonTitle: 'Mute this monitor',
    options: { opensAppToForeground: false, isDestructive: true, isAuthenticationRequired: true },
  };
  await Promise.all([
    Notifications.setNotificationCategoryAsync(categories.firing, [
      { identifier: actions.acknowledge, buttonTitle: 'Acknowledge', options: background },
      { identifier: actions.snooze, buttonTitle: pushSnooze.label, options: background },
      mute,
    ]),
    Notifications.setNotificationCategoryAsync(categories.resolved, [mute]),
  ]);
}

function isAction(identifier: string): identifier is Action {
  return Object.values<string>(actions).includes(identifier);
}

/** Responses already run, by notification and button, kept for a day. */
const doneKey = 'pushActions';
const day = 86_400_000;
const running = new Set<string>();

/**
 * Claims a response so it runs once. Android can hand the same tap to a background task and, once the app opens, to
 * its listener, in two JavaScript runtimes, so the claim is kept on disk as well as in memory.
 */
function claim(key: string, now: number = Date.now()): boolean {
  if (running.has(key)) {
    return false;
  }
  running.add(key);
  let done: Record<string, number> = {};
  try {
    done = JSON.parse(Storage.getItemSync(doneKey) ?? '{}') as Record<string, number>;
  } catch {
    done = {};
  }
  if (done[key] !== undefined) {
    return false;
  }
  const kept = Object.fromEntries(Object.entries(done).filter(([, at]) => now - at < day));
  Storage.setItemSync(doneKey, JSON.stringify({ ...kept, [key]: now }));
  return true;
}

/**
 * The monitor's name and where it fired, from the push's `[Warning] name on project` or `[Resolved] name on project`
 * title, or the `Firing: name` and `Resolved: name` of servers from before severities led the title.
 */
export function alertName(title: string | null | undefined): string {
  return (title ?? '').replace(/^(\[[A-Za-z]+\] |(Firing|Resolved): )/, '') || 'The alert';
}

type Report = { outcome: Outcome; title: string; body: string };

/**
 * Runs the button a person pressed on an alert push, then replaces the push with a quiet notification saying what
 * happened, or what went wrong and that tapping it opens the alert. Other responses are left alone.
 */
export async function handleAction(response: Notifications.NotificationResponse): Promise<void> {
  const action = response.actionIdentifier;
  const push = readPush(response.notification);
  if (!isAction(action) || push === null || push.outcome !== undefined) {
    return;
  }
  const identifier = response.notification.request.identifier;
  if (!claim(`${identifier}:${action}`)) {
    return;
  }
  const name = alertName(response.notification.request.content.title);
  let report: Report;
  try {
    // A headless start on Android has no screen to have loaded an OAuth sign-in's session. An email sign-in's is in
    // the cookie store, so a failed read still leaves it to try.
    await loadSession().catch(() => undefined);
    report = await run(action, push, name);
    track(events[action], { path: '/alerts/:id', props: { source: 'push' } });
  } catch (caught) {
    report = failure(action, caught, name);
  }
  await Notifications.dismissNotificationAsync(identifier).catch(() => undefined);
  // A headless start on Android may come before any screen made the channels.
  await createChannels().catch(() => undefined);
  await Notifications.scheduleNotificationAsync({
    content: {
      title: report.title,
      body: report.body,
      // The push's own fields, so tapping it opens the alert, and the outcome, so the alert can say what happened.
      data: { ...push, outcome: report.outcome },
      sound: false,
      ...(Platform.OS === 'android' ? {} : { interruptionLevel: 'passive' as const }),
    },
    trigger: Platform.OS === 'android' ? { channelId: channels.results } : null,
  });
}

const events: Record<Action, string> = {
  acknowledge: 'alert_acknowledged',
  snooze: 'alerts_snoozed',
  mute: 'monitor_muted',
};

async function run(action: Action, push: AlertPush, name: string): Promise<Report> {
  switch (action) {
    case 'acknowledge': {
      const alert = await acknowledgeAlert(push.organizationId, push.alertId, true);
      // The open alert and every list read it again, with the escalation the server stopped.
      void refreshAlerts(queryClient, push.organizationId);
      return {
        outcome: 'acknowledged',
        title: `Acknowledged: ${alert.name || name}`,
        body: alert.escalationId
          ? 'Your team sees that you have it, and its escalation stopped. It keeps firing until its usage recovers.'
          : 'Your team sees that you have it. It keeps firing until its usage recovers.',
      };
    }
    case 'snooze': {
      const until = new Date(Date.now() + pushSnooze.minutes * 60_000);
      const prefs = await changePrefs((current) => withSnooze(current, push.organizationId, until));
      queryClient.setQueryData(['prefs'], prefs);
      await scheduleReminder(push.organizationId, 'this organization', until).catch(() => undefined);
      return {
        outcome: 'snoozed',
        title: `Notifications snoozed until ${formatUntil(until)}`,
        body: 'No notifications from this organization for an hour. Alerts still fire and show in Beep.',
      };
    }
    case 'mute': {
      if (push.unsubscribeToken === '') {
        throw new Error('This notification can’t mute its monitor.');
      }
      await muteMonitor(push.unsubscribeToken);
      return {
        outcome: 'muted',
        title: `Muted: ${name}`,
        body: 'You won’t get its alerts by notification or email. Tap to undo.',
      };
    }
  }
}

const verbs: Record<Action, string> = {
  acknowledge: 'acknowledge',
  snooze: 'snooze notifications',
  mute: 'mute the monitor',
};

/** Says why a button failed, in terms of what the person can do about it. */
export function failure(action: Action, caught: unknown, name: string): Report {
  const title = `Couldn’t ${verbs[action]}`;
  if (caught instanceof AppwriteException && caught.type === 'alert_resolved') {
    return { outcome: 'failed', title: `${name} has resolved`, body: 'Only a firing alert can be acknowledged.' };
  }
  if (caught instanceof AppwriteException && caught.type === 'user_unauthorized') {
    return { outcome: 'failed', title, body: 'Your role can’t change this alert. Ask an owner or developer.' };
  }
  if (caught instanceof AppwriteException && caught.code === 401) {
    return { outcome: 'failed', title, body: 'Sign in to Beep again, then try from the alert.' };
  }
  const reason = caught instanceof Error && caught.message !== '' ? caught.message : 'Something went wrong.';
  return { outcome: 'failed', title, body: `${reason} Tap to try again from the alert.` };
}
