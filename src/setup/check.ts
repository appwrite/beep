import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { demo } from '@/appwrite/client';
import { channels, createChannels } from '@/push/channels';
import { registerDevice } from '@/push/device';
import { deviceName } from '@/theme/platform';
import { type Delivery, sendSetupPush } from '@/updates/push';

/**
 * Sends this device a push the way an alert arrives. It registers the device with the console account first, since
 * that's where alerts go: a target that went missing comes back, a rotated token is updated. The push itself comes
 * from Beep's own project, through the same APNs and FCM keys. Demo builds have no server, so they schedule it here.
 */
export async function checkDevice(critical: boolean): Promise<Delivery> {
  if (demo) {
    await createChannels();
    await Notifications.scheduleNotificationAsync({
      content: {
        title: 'Beep is set up',
        body: critical
          ? 'This is how a critical monitor rings, even on silent.'
          : 'This is how an alert arrives when a monitor fires.',
        sound: critical ? 'siren.caf' : 'default',
        ...(critical ? { interruptionLevel: 'critical' as const } : {}),
        data: { type: 'setup' },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: 5,
        ...(Platform.OS === 'android' ? { channelId: critical ? channels.critical : channels.alerts } : {}),
      },
    });
    return 'delivered';
  }
  if ((await registerDevice(false)) !== 'granted') {
    throw new Error(`Notifications are off for Beep on this ${deviceName}.`);
  }
  return sendSetupPush(critical);
}
