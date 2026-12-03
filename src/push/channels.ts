import * as Notifications from 'expo-notifications';
import {
  AndroidAudioContentType,
  AndroidAudioUsage,
  AndroidImportance,
  AndroidNotificationVisibility,
} from 'expo-notifications';
import { Platform } from 'react-native';

import { pink } from '@/theme/tokens';

/**
 * Android notification channels. On Android 8 and later the channel, not the message, decides a
 * notification's sound and whether it breaks through Do Not Disturb, so the server names one per push:
 * `alerts` for every alert (also the default for pushes that name none), `critical` for critical monitors. The
 * app posts to `results` and `outcomes` itself, to say what a push's button did, without a sound: `outcomes` when
 * the report has buttons of its own, `results` when it doesn't.
 */
export const channels = {
  alerts: 'alerts',
  updates: 'updates',
  critical: 'critical',
  results: 'results',
  outcomes: 'outcomes',
} as const;

/** Creates the channels; Android 13 also needs one before it asks for the notification permission. */
export async function createChannels(): Promise<void> {
  if (Platform.OS !== 'android') {
    return;
  }
  await Notifications.setNotificationChannelAsync(channels.alerts, {
    name: 'Alerts',
    description: 'Usage and budget alerts, when they fire and resolve',
    importance: AndroidImportance.HIGH,
    lightColor: pink[500],
    vibrationPattern: [0, 250, 150, 250],
    lockscreenVisibility: AndroidNotificationVisibility.PUBLIC,
  });
  await Notifications.setNotificationChannelAsync(channels.updates, {
    name: 'Product updates',
    importance: AndroidImportance.DEFAULT,
  });
  // Rings like an alarm: the alarm stream plays when the ringer is silent, and with "Override Do Not
  // Disturb" on (which only the person can turn on) it also rings in Do Not Disturb.
  await Notifications.setNotificationChannelAsync(channels.critical, {
    name: 'Critical alerts',
    description: 'Monitors your team set to Critical, which ring through silent mode',
    importance: AndroidImportance.MAX,
    sound: 'critical.wav',
    bypassDnd: true,
    audioAttributes: {
      usage: AndroidAudioUsage.ALARM,
      contentType: AndroidAudioContentType.SONIFICATION,
    },
    lightColor: pink[500],
    vibrationPattern: [0, 600, 300, 600, 300, 600],
    lockscreenVisibility: AndroidNotificationVisibility.PUBLIC,
  });
  // Android collapses low-importance notifications into its Silent section with their buttons hidden, so a report with
  // an Undo stays in the main list, where the newest shows expanded; without a sound or vibration it still arrives
  // quietly. Reports without buttons stay in `results`, so they don't bundle with the next alert.
  await Notifications.setNotificationChannelAsync(channels.results, {
    name: 'Notification actions',
    description: 'What Acknowledge, Snooze or Mute did when pressed on an alert',
    importance: AndroidImportance.LOW,
    lightColor: pink[500],
    lockscreenVisibility: AndroidNotificationVisibility.PRIVATE,
  });
  await Notifications.setNotificationChannelAsync(channels.outcomes, {
    name: 'Notification actions you can undo',
    description: 'What Acknowledge, Snooze or Mute did when pressed on an alert, with a way to undo it',
    importance: AndroidImportance.DEFAULT,
    sound: null,
    enableVibrate: false,
    lightColor: pink[500],
    lockscreenVisibility: AndroidNotificationVisibility.PRIVATE,
  });
}
