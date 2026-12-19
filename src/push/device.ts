import * as Notifications from 'expo-notifications';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { AppwriteException, ID } from 'react-native-appwrite';

import { account, bundleId, demo } from '@/appwrite/client';
import { createChannels } from '@/push/channels';
import { readData, readPush, readReadPush } from '@/push/payload';
import { forgetUpdates, registerUpdates } from '@/updates/push';

/** This install's push target on the console project. */
const targetKey = 'pushTarget';

/**
 * APNs tokens say which app and environment they belong to: development builds get sandbox tokens,
 * TestFlight and App Store builds production ones. Android's FCM tokens need neither.
 */
const apns = Platform.OS === 'ios' ? { bundleId, environment: __DEV__ ? 'sandbox' : 'production' } : {};

/**
 * Alerts show as banners and play their sound while the app is open, like in the background. What a push's button
 * did shows without a sound. A read push only takes other pushes down, so it never shows.
 */
Notifications.setNotificationHandler({
  handleNotification: async (notification) => {
    const shown = readReadPush(readData(notification)) === null;
    return {
      shouldShowBanner: shown,
      shouldShowList: shown,
      shouldPlaySound: shown && readPush(notification)?.outcome === undefined,
      shouldSetBadge: false,
    };
  },
});

/** Whether this install has registered a push target, read synchronously so a screen can decide before it renders. */
export function hasPushTarget(): boolean {
  return SecureStore.getItem(targetKey) !== null;
}

export type Permission = 'granted' | 'denied' | 'undetermined';

export async function getPermission(): Promise<Permission> {
  const { status } = await Notifications.getPermissionsAsync();
  return status as Permission;
}

/** `askable`: the system prompt can still show. Android 13 and later report `denied` until the first ask. */
export type Access = 'granted' | 'askable' | 'denied';

export async function getAccess(): Promise<Access> {
  const { status, canAskAgain } = await Notifications.getPermissionsAsync();
  return status === 'granted' ? 'granted' : canAskAgain ? 'askable' : 'denied';
}

/** Asks once for alerts, sounds and badges; the system answers from the stored choice after that. */
export async function requestPermission(): Promise<Permission> {
  await createChannels();
  const { status } = await Notifications.requestPermissionsAsync({
    ios: { allowAlert: true, allowSound: true, allowBadge: true },
  });
  return status as Permission;
}

let registration: Promise<void> = Promise.resolve();

/**
 * Registers this install's raw APNs token (iOS) or FCM token (Android) as a push target of the signed-in
 * console account, or moves the existing target to a rotated token. The server keeps one target per session,
 * so a repeated registration updates rather than duplicates.
 */
export function register(token: string): Promise<void> {
  // One at a time: fetching the token also fires the rotation listener, and two creates would collide.
  registration = registration.then(
    () => save(token),
    () => save(token),
  );
  return registration;
}

async function save(token: string): Promise<void> {
  if (demo) {
    return;
  }
  // Product updates are a separate project; a failure there never blocks alert pushes.
  void registerUpdates(token).catch((error: Error) =>
    console.warn('Product updates registration failed:', error.message),
  );
  const targetId = await SecureStore.getItemAsync(targetKey);
  if (targetId !== null) {
    try {
      await account.updatePushTarget({ targetId, identifier: token, ...apns });
      return;
    } catch (error) {
      // The target went with an earlier session; register afresh.
      if (!(error instanceof AppwriteException && error.code === 404)) {
        throw error;
      }
    }
  }
  const target = await account.createPushTarget({ targetId: ID.unique(), identifier: token, ...apns });
  await SecureStore.setItemAsync(targetKey, target.$id);
}

/**
 * Requests permission if needed and `ask` allows it, then registers this install. Returns whether pushes can show.
 * Without `ask` it only registers an install that already has permission, so the prompt waits for an explanation.
 */
export async function registerDevice(ask = true): Promise<Permission> {
  await createChannels();
  // Not `undetermined`: Android 13 and later report `denied` until the first ask, so `canAskAgain` is what says it's open.
  const { status, canAskAgain } = await Notifications.getPermissionsAsync();
  const permission = ask && status !== 'granted' && canAskAgain ? await requestPermission() : (status as Permission);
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
  await forgetUpdates().catch((error: Error) => console.warn('Product updates sign-out failed:', error.message));
}
