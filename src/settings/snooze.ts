import * as Notifications from 'expo-notifications';

import { formatTime } from '@/alerts/format';
import { categories } from '@/push/categories';

/** How long a snooze can last, from the sheet. None is open-ended: muting is what stays. */
export const durations = [
  { label: '30 minutes', minutes: 30 },
  { label: '1 hour', minutes: 60 },
  { label: '4 hours', minutes: 240 },
  { label: '24 hours', minutes: 1440 },
] as const;

/** `3:45 PM` today, `Tomorrow 9:00 AM` after midnight. */
export function formatUntil(until: Date, now: Date = new Date()): string {
  const sameDay = until.toDateString() === now.toDateString();
  return sameDay ? formatTime(until.toISOString()) : `tomorrow ${formatTime(until.toISOString())}`;
}

/** One reminder per snoozed key, so snoozing again replaces it rather than adding a second. */
const reminderId = (key: string) => `snooze-end:${key}`;

/**
 * Says on this device when a snooze ends, so pushes coming back isn't a surprise. The server needs no word: the
 * snooze runs out by itself. Other devices get no reminder; they get the pushes again all the same.
 */
export async function scheduleReminder(key: string, name: string, until: Date): Promise<void> {
  await cancelReminder(key);
  await Notifications.scheduleNotificationAsync({
    identifier: reminderId(key),
    content: {
      title: 'Notifications are back on',
      body: `The snooze for ${name} ended. Beep will notify you when an alert fires.`,
      // What Snooze 1 more hour snoozes again, and names in its reminder.
      data: { type: 'snooze', key, name, until: until.toISOString() },
      categoryIdentifier: categories.snoozeEnded,
    },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: until },
  });
}

export async function cancelReminder(key: string): Promise<void> {
  await Notifications.cancelScheduledNotificationAsync(reminderId(key)).catch(() => undefined);
}
