import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Linking } from 'react-native';

import { bundleId } from '@/appwrite/client';
import { channels, createChannels } from '@/push/channels';

/**
 * Android. Critical pushes arrive on the `critical` channel, which rings on the alarm stream, so it
 * plays with the ringer on silent. Breaking through Do Not Disturb takes the channel's "Override Do Not
 * Disturb" switch, which only the person can turn on:
 * - `allowed`: the channel is on and overrides Do Not Disturb.
 * - `available`: the channel is on but doesn't override Do Not Disturb yet, or notifications haven't been asked for.
 * - `off`: the person refused notifications, or turned them or the channel off.
 * - `unavailable`: never on Android; kept so both platforms share one type.
 */
export type Critical = 'allowed' | 'available' | 'off' | 'unavailable';

export const entitled = true;

export async function getCritical(): Promise<Critical> {
  // Android 13 and later reports `denied` until the person answers the system prompt, since notifications stay off
  // until then; `canAskAgain` tells that apart from a refusal, so the app still offers to ask.
  const { status, canAskAgain } = await Notifications.getPermissionsAsync();
  if (status !== 'granted') {
    return status === 'denied' && !canAskAgain ? 'off' : 'available';
  }
  const channel = await Notifications.getNotificationChannelAsync(channels.critical);
  if (channel === null) {
    return 'available';
  }
  if (channel.importance === AndroidImportance.NONE) {
    return 'off';
  }
  return channel.bypassDnd ? 'allowed' : 'available';
}

/** Asks for notifications if needed, then opens the critical channel's settings for the override switch. */
export async function requestCritical(): Promise<Critical> {
  await createChannels();
  const { status } = await Notifications.requestPermissionsAsync();
  if (status !== 'granted') {
    return 'off';
  }
  await openSettings();
  return getCritical();
}

/** The `critical` channel's page in Android Settings. */
export async function openSettings(): Promise<void> {
  await Linking.sendIntent('android.settings.CHANNEL_NOTIFICATION_SETTINGS', [
    { key: 'android.provider.extra.APP_PACKAGE', value: bundleId },
    { key: 'android.provider.extra.CHANNEL_ID', value: channels.critical },
  ]);
}

/** Rings this phone in five seconds on the critical channel, to try the setup. */
export async function sendTest(): Promise<void> {
  await createChannels();
  await Notifications.scheduleNotificationAsync({
    content: {
      title: 'Test: Critical alert',
      body: 'This is how a critical monitor rings on this phone.',
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds: 5,
      channelId: channels.critical,
    },
  });
}
