import * as Notifications from 'expo-notifications';
import * as SecureStore from 'expo-secure-store';
import { AppwriteException, ID } from 'react-native-appwrite';

import { account, bundleId, demo } from '@/appwrite/client';

/** This install's push target on the console project. */
const targetKey = 'pushTarget';

/** Development builds get sandbox APNs tokens; TestFlight and App Store builds get production ones. */
const environment = __DEV__ ? 'sandbox' : 'production';

/** Alerts show as banners and play their sound while the app is open, like in the background. */
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export type Permission = 'granted' | 'denied' | 'undetermined';

export async function getPermission(): Promise<Permission> {
  const { status } = await Notifications.getPermissionsAsync();
  return status as Permission;
}

/** Asks once for alerts, sounds and badges; iOS answers from the stored choice after that. */
export async function requestPermission(): Promise<Permission> {
  const { status } = await Notifications.requestPermissionsAsync({
    ios: { allowAlert: true, allowSound: true, allowBadge: true },
  });
  return status as Permission;
}

/**
 * Registers this install's raw APNs token as a push target of the signed-in console account, or moves
 * the existing target to a rotated token. The server keeps one target per session, so a repeated
 * registration updates rather than duplicates.
 */
export async function register(token: string): Promise<void> {
  if (demo) {
    return;
  }
  const targetId = await SecureStore.getItemAsync(targetKey);
  if (targetId !== null) {
    try {
      await account.updatePushTarget({ targetId, identifier: token, bundleId, environment });
      return;
    } catch (error) {
      // The target went with an earlier session; register afresh.
      if (!(error instanceof AppwriteException && error.code === 404)) {
        throw error;
      }
    }
  }
  const target = await account.createPushTarget({ targetId: ID.unique(), identifier: token, bundleId, environment });
  await SecureStore.setItemAsync(targetKey, target.$id);
}

/** Requests permission if needed, then registers this install. Returns whether pushes can show. */
export async function registerDevice(): Promise<Permission> {
  let permission = await getPermission();
  if (permission === 'undetermined') {
    permission = await requestPermission();
  }
  if (permission !== 'granted') {
    return permission;
  }
  const { data } = await Notifications.getDevicePushTokenAsync();
  await register(String(data));
  return permission;
}

/** Signing out deletes the session and, with it, the target on the server; this forgets the local ID. */
export async function forgetDevice(): Promise<void> {
  await SecureStore.deleteItemAsync(targetKey);
}
