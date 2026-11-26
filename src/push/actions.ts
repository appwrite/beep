import * as Notifications from 'expo-notifications';
import { Storage } from 'expo-sqlite/kv-store';
import { Platform } from 'react-native';
import { AppwriteException } from 'react-native-appwrite';

import { acknowledgeAlert, muteMonitor, unmuteMonitor } from '@/alerts/api';
import { refreshAlerts } from '@/alerts/queries';
import { track } from '@/analytics/tracker';
import { loadSession } from '@/auth/stored';
import { type Action, actions, categories } from '@/push/categories';
import { channels, createChannels } from '@/push/channels';
import { type AlertPush, type Outcome, readData, readPush } from '@/push/payload';
import { queryClient } from '@/query/provider';
import { changePrefs, everyOrganization, withoutSnooze, withSnooze } from '@/settings/prefs';
import { cancelReminder, formatUntil, scheduleReminder } from '@/settings/snooze';

/** A push's snooze has one length, so it's one tap; the snooze sheet offers the others. */
export const pushSnooze = { minutes: 60, label: 'Snooze 1 hour' };

/** The longer snooze the Snoozed notification offers, for work that takes more than the hour. */
export const longSnooze = { minutes: 240, label: 'Make it 4 hours' };

/** Android lays the buttons out in one row, where "Mute this monitor" doesn't fit beside two others. */
const muteTitle = Platform.OS === 'android' ? 'Mute' : 'Mute this monitor';

/**
 * Acknowledging is shared and undoable, and snoozing is personal and ends by itself, so both work from the lock
 * screen. Muting stops email too, so it asks to unlock. A critical alert rings through silent mode, so its push offers
 * neither snoozing nor muting: a half-awake press would quiet an incident, and both stay a tap away in the alert.
 * The notifications that say what a button did offer the way back.
 */
export async function registerCategories(): Promise<void> {
  const background = { opensAppToForeground: false, isDestructive: false, isAuthenticationRequired: false };
  const button = (identifier: Action, buttonTitle: string) => ({ identifier, buttonTitle, options: background });
  const acknowledge = button(actions.acknowledge, 'Acknowledge');
  const mute = {
    identifier: actions.mute,
    buttonTitle: muteTitle,
    options: { opensAppToForeground: false, isDestructive: true, isAuthenticationRequired: true },
  };
  const open = {
    identifier: actions.open,
    buttonTitle: 'Open alert',
    options: { opensAppToForeground: true, isDestructive: false, isAuthenticationRequired: false },
  };
  await Promise.all([
    Notifications.setNotificationCategoryAsync(categories.firing, [
      acknowledge,
      button(actions.snooze, pushSnooze.label),
      mute,
    ]),
    Notifications.setNotificationCategoryAsync(categories.critical, [acknowledge, open]),
    Notifications.setNotificationCategoryAsync(categories.resolved, [mute]),
    Notifications.setNotificationCategoryAsync(categories.acknowledged, [button(actions.undo, 'Undo')]),
    Notifications.setNotificationCategoryAsync(categories.snoozed, [
      button(actions.resume, 'Resume now'),
      button(actions.extend, longSnooze.label),
    ]),
    Notifications.setNotificationCategoryAsync(categories.muted, [button(actions.unmute, 'Unmute')]),
    Notifications.setNotificationCategoryAsync(categories.failed, [button(actions.retry, 'Try again')]),
    Notifications.setNotificationCategoryAsync(categories.snoozeEnded, [
      button(actions.again, `Snooze ${pushSnooze.minutes / 60} more hour`),
    ]),
  ]);
}

/** Whether a response opens the notification's alert: a tap on it, or its Open alert button. */
export function opens(response: Notifications.NotificationResponse): boolean {
  return (
    response.actionIdentifier === Notifications.DEFAULT_ACTION_IDENTIFIER || response.actionIdentifier === actions.open
  );
}

function isAction(identifier: string): identifier is Action {
  return Object.values<string>(actions).includes(identifier);
}

/** The buttons on an alert push; the rest are on the notifications Beep posts after one of them ran. */
const alertActions: Action[] = [actions.acknowledge, actions.snooze, actions.mute];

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

type Report = {
  outcome: Outcome;
  title: string;
  body: string;
  /** The buttons the report offers; none when there's no way back from here. */
  category?: string;
  /** Fields the report keeps for its own buttons. */
  data?: Partial<AlertPush>;
};

/**
 * Runs the button a person pressed on an alert push, or on the notification Beep posted after one, then replaces the
 * notification with a quiet one saying what happened, or what went wrong and that tapping it opens the alert. The
 * reminder that a snooze ended has its own button. Other responses are left alone.
 */
export async function handleAction(response: Notifications.NotificationResponse): Promise<void> {
  const action = response.actionIdentifier;
  if (!isAction(action) || action === actions.open) {
    return;
  }
  if (action === actions.again) {
    await snoozeAgain(response);
    return;
  }
  const push = readPush(response.notification);
  // An alert push's buttons run on the push, and the way back on the notification that said what they did.
  if (push === null || alertActions.includes(action) !== (push.outcome === undefined)) {
    return;
  }
  const identifier = response.notification.request.identifier;
  if (!claim(`${identifier}:${action}`)) {
    return;
  }
  // A report's title leads with what happened, so it carries the alert's name in its data.
  const name = push.name ?? alertName(response.notification.request.content.title);
  const pressed = action === actions.retry ? push.action : action;
  let report: Report;
  try {
    if (pressed === undefined || !isRunnable(pressed)) {
      throw new Error('This notification can’t try again.');
    }
    // A headless start on Android has no screen to have loaded an OAuth sign-in's session. An email sign-in's is in
    // the cookie store, so a failed read still leaves it to try.
    await loadSession().catch(() => undefined);
    report = await run(pressed, push, name);
    const [event, props] = events[pressed];
    track(event, { path: '/alerts/:id', props: { ...props, source: 'push' } });
  } catch (caught) {
    report = failure(pressed ?? action, caught, name);
  }
  await Notifications.dismissNotificationAsync(identifier).catch(() => undefined);
  await post({
    title: report.title,
    body: report.body,
    // The push's own fields, so tapping it opens the alert; the outcome, so the alert can say what happened; and the
    // button, so Try again knows what to run.
    data: { ...strip(push), name, ...report.data, outcome: report.outcome, action: pressed ?? action },
    category: report.category,
  });
}

/** The alert push's own fields, without what an earlier report added. */
function strip(push: AlertPush): AlertPush {
  const { outcome: _outcome, action: _action, acknowledgedAt: _acknowledgedAt, name: _name, ...fields } = push;
  return fields;
}

/** Posts a quiet notification without a sound, on Android in the channel for what buttons did. */
async function post(report: { title: string; body: string; data: Record<string, unknown>; category?: string }) {
  // A headless start on Android may come before any screen made the channels.
  await createChannels().catch(() => undefined);
  await Notifications.scheduleNotificationAsync({
    content: {
      title: report.title,
      body: report.body,
      data: report.data,
      sound: false,
      ...(report.category === undefined ? {} : { categoryIdentifier: report.category }),
      ...(Platform.OS === 'android' ? {} : { interruptionLevel: 'passive' as const }),
    },
    trigger:
      Platform.OS === 'android'
        ? { channelId: report.category === undefined ? channels.results : channels.outcomes }
        : null,
  });
}

const events: Record<Exclude<Action, 'open' | 'retry' | 'again'>, [string, Record<string, string>]> = {
  acknowledge: ['alert_acknowledged', { acknowledged: 'true' }],
  undo: ['alert_acknowledged', { acknowledged: 'false' }],
  snooze: ['alerts_snoozed', { minutes: String(pushSnooze.minutes) }],
  extend: ['alerts_snoozed', { minutes: String(longSnooze.minutes) }],
  resume: ['alerts_resumed', {}],
  mute: ['monitor_muted', {}],
  unmute: ['monitor_unmuted', {}],
};

type Runnable = keyof typeof events;

function isRunnable(action: Action): action is Runnable {
  return action in events;
}

async function run(action: Runnable, push: AlertPush, name: string): Promise<Report> {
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
        category: categories.acknowledged,
        data: alert.acknowledgedAt ? { acknowledgedAt: alert.acknowledgedAt } : {},
      };
    }
    case 'undo': {
      // Undoes only this button's acknowledgement: one made since, by anyone, stays.
      const alert = await acknowledgeAlert(push.organizationId, push.alertId, false, push.acknowledgedAt ?? null);
      void refreshAlerts(queryClient, push.organizationId);
      if (alert.acknowledgedAt) {
        return {
          outcome: 'acknowledged',
          title: `${alert.acknowledgedByName || 'Someone'} has ${alert.name || name}`,
          body: 'They acknowledged it after you, so it stays acknowledged.',
        };
      }
      return {
        outcome: 'unacknowledged',
        title: `Acknowledgement undone: ${alert.name || name}`,
        body: alert.escalationId
          ? 'Your team no longer sees that you have it, and its escalation goes on.'
          : 'Your team no longer sees that you have it.',
      };
    }
    case 'snooze':
    case 'extend': {
      const minutes = action === 'snooze' ? pushSnooze.minutes : longSnooze.minutes;
      const until = await snooze(push.organizationId, 'this organization', minutes);
      return {
        outcome: 'snoozed',
        title: `Notifications snoozed until ${formatUntil(until)}`,
        body: `No notifications from this organization for ${minutes === 60 ? 'an hour' : `${minutes / 60} hours`}. Alerts still fire and show in Beep.`,
        // The longer snooze is already the one it offers.
        category: action === 'snooze' ? categories.snoozed : undefined,
      };
    }
    case 'resume': {
      const prefs = await changePrefs((current) => withoutSnooze(current, push.organizationId));
      queryClient.setQueryData(['prefs'], prefs);
      await Promise.all([cancelReminder(push.organizationId), cancelReminder(everyOrganization)]);
      return {
        outcome: 'resumed',
        title: 'Notifications are back on',
        body: 'Beep will notify you when an alert in this organization fires.',
      };
    }
    case 'mute': {
      await muteMonitor(token(push));
      return {
        outcome: 'muted',
        title: `Muted: ${name}`,
        body: 'You won’t get its alerts by notification or email.',
        category: categories.muted,
      };
    }
    case 'unmute': {
      await unmuteMonitor(token(push));
      return {
        outcome: 'unmuted',
        title: `Unmuted: ${name}`,
        body: 'You’ll get its alerts by notification and email again.',
      };
    }
  }
}

function token(push: AlertPush): string {
  if (push.unsubscribeToken === '') {
    throw new Error('This notification can’t mute its monitor.');
  }
  return push.unsubscribeToken;
}

/** Snoozes `key` (an organization ID or every organization) for `minutes`, with a reminder when it ends. */
async function snooze(key: string, name: string, minutes: number): Promise<Date> {
  const until = new Date(Date.now() + minutes * 60_000);
  const prefs = await changePrefs((current) => withSnooze(current, key, until));
  queryClient.setQueryData(['prefs'], prefs);
  await scheduleReminder(key, name, until).catch(() => undefined);
  return until;
}

/** Snooze 1 more hour, on the reminder that a snooze ended: snoozes what that snooze held back again. */
async function snoozeAgain(response: Notifications.NotificationResponse): Promise<void> {
  const data = readData(response.notification);
  if (data?.type !== 'snooze' || typeof data.key !== 'string' || data.key === '') {
    return;
  }
  const identifier = response.notification.request.identifier;
  if (!claim(`${identifier}:${actions.again}`)) {
    return;
  }
  const name = typeof data.name === 'string' && data.name !== '' ? data.name : 'this organization';
  await Notifications.dismissNotificationAsync(identifier).catch(() => undefined);
  try {
    await loadSession().catch(() => undefined);
    const until = await snooze(data.key, name, pushSnooze.minutes);
    track('alerts_snoozed', { props: { minutes: String(pushSnooze.minutes), source: 'push' } });
    await post({
      title: `Notifications snoozed until ${formatUntil(until)}`,
      body: `No notifications from ${name} for another hour. Alerts still fire and show in Beep.`,
      data: { type: 'snooze', outcome: 'snoozed' },
    });
  } catch {
    // The reminder's own fields and button, so pressing it again tries again.
    await post({
      title: 'Couldn’t snooze notifications',
      body: 'Try again, or snooze from Beep.',
      data: { type: 'snooze', key: data.key, name },
      category: categories.snoozeEnded,
    });
  }
}

const verbs: Record<Action, string> = {
  acknowledge: 'acknowledge',
  undo: 'undo the acknowledgement',
  snooze: 'snooze notifications',
  extend: 'snooze notifications',
  again: 'snooze notifications',
  resume: 'resume notifications',
  mute: 'mute the monitor',
  unmute: 'unmute the monitor',
  open: 'open the alert',
  retry: 'try again',
};

/**
 * Says why a button failed, in terms of what the person can do about it. Only a failure that pressing again could fix
 * offers Try again; the others need the app.
 */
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
  // A dropped connection or a server error can pass on a second press; a rejected request won't.
  const retryable = !(caught instanceof AppwriteException && caught.code >= 400 && caught.code < 500);
  return {
    outcome: 'failed',
    title,
    body: `${reason} Tap to try again from the alert.`,
    ...(retryable ? { category: categories.failed } : {}),
  };
}
