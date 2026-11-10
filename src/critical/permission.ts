import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { Linking } from 'react-native';

import { deviceName } from '@/theme/platform';

/**
 * iOS. Android's version, `permission.android.ts`, works through a notification channel instead.
 *
 * Where critical alerts stand on this iPhone:
 * - `allowed`: they ring through silent mode, Do Not Disturb and Sleep.
 * - `available`: not asked yet.
 * - `off`: the person turned them off, or notifications are off; iOS Settings turns them back on.
 * - `unavailable`: this build has no Critical Alerts entitlement, so iOS never asks; critical pushes arrive as normal ones.
 */
export type Critical = 'allowed' | 'available' | 'off' | 'unavailable';

/** Whether this build carries the Critical Alerts entitlement (`plugins/critical-alerts.js`). */
export const entitled = Constants.expoConfig?.extra?.criticalAlerts === true;

export async function getCritical(): Promise<Critical> {
  const settings = await Notifications.getPermissionsAsync();
  if (!entitled) {
    return 'unavailable';
  }
  if (settings.ios?.allowsCriticalAlerts === true) {
    return 'allowed';
  }
  // iOS asks for critical alerts in its own sheet the first time the app requests them.
  return settings.status === 'denied' || settings.ios?.allowsCriticalAlerts === false ? 'off' : 'available';
}

/**
 * Asks for alerts, sounds, badges and critical alerts in one sheet. Without the entitlement iOS drops the
 * critical option and grants the rest, which leaves pushes working as normal ones.
 */
export async function requestCritical(): Promise<Critical> {
  const settings = await Notifications.requestPermissionsAsync({
    ios: { allowAlert: true, allowSound: true, allowBadge: true, allowCriticalAlerts: true },
  });
  if (!entitled) {
    return 'unavailable';
  }
  return settings.ios?.allowsCriticalAlerts === true ? 'allowed' : 'off';
}

/** Rings this iPhone in five seconds the way a critical alert would, to try the setup. */
export async function sendTest(): Promise<void> {
  await Notifications.scheduleNotificationAsync({
    content: {
      title: 'Test: Critical alert',
      body: `This is how a critical monitor rings on this ${deviceName}.`,
      sound: 'siren.caf',
      interruptionLevel: 'critical',
    },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: 5 },
  });
}

/** Where the person turns critical alerts back on: the app's page in iOS Settings. */
export function openSettings(): Promise<void> {
  return Linking.openSettings();
}
