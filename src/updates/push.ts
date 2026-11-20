import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { Account, AppwriteException, Client, ID, Messaging } from 'react-native-appwrite';

import { bundleId, demo } from '@/appwrite/client';

/**
 * Product update pushes come from Beep's own Appwrite project through Appwrite Messaging, apart from the console
 * account: each install signs in anonymously, registers its push token and subscribes to the `changelog` topic.
 */
const client = new Client().setEndpoint('https://fra.cloud.appwrite.io/v1').setProject('beep').setPlatform(bundleId);
const account = new Account(client);
const messaging = new Messaging(client);

const topicId = 'changelog';
const targetKey = 'updatesTarget';
const enabledKey = 'productUpdates';
const providerId = Platform.OS === 'ios' ? 'apns' : 'fcm';

/** Whether this install gets product update pushes. On until turned off. */
export async function productUpdates(): Promise<boolean> {
  return (await SecureStore.getItemAsync(enabledKey)) !== 'off';
}

let registration: Promise<void> = Promise.resolve();

/**
 * Registers this install's push token with Beep's project, subscribed unless product updates are off. One at a time:
 * the first registration and the token listener run together, and a second anonymous session would replace the one
 * that owns the target, so subscribing it would fail.
 */
export function registerUpdates(token: string): Promise<void> {
  registration = registration.then(
    () => register(token),
    () => register(token),
  );
  return registration;
}

async function register(token: string): Promise<void> {
  if (demo) {
    return;
  }
  const targetId = await target(token);
  if (await productUpdates()) {
    await subscribe(targetId);
  }
}

export async function setProductUpdates(enabled: boolean): Promise<void> {
  await SecureStore.setItemAsync(enabledKey, enabled ? 'on' : 'off');
  const targetId = await SecureStore.getItemAsync(targetKey);
  if (demo || targetId === null) {
    return;
  }
  if (enabled) {
    await subscribe(targetId);
    return;
  }
  await messaging.deleteSubscriber({ topicId, subscriberId: targetId }).catch(ignore(404));
}

/** Signing out of Beep stops product updates too: deleting the target removes its subscription. */
export async function forgetUpdates(): Promise<void> {
  const targetId = await SecureStore.getItemAsync(targetKey);
  if (targetId === null) {
    return;
  }
  // The ID is kept until the server has let go of the target, so a failed delete can be retried.
  if (!demo) {
    await account.deletePushTarget({ targetId }).catch(ignore(401, 404));
  }
  await SecureStore.deleteItemAsync(targetKey);
}

/** This install's push target, moved to a rotated token, or created with a new anonymous session if it's gone. */
async function target(token: string): Promise<string> {
  const targetId = await SecureStore.getItemAsync(targetKey);
  if (targetId !== null) {
    try {
      await account.updatePushTarget({ targetId, identifier: token });
      return targetId;
    } catch (error) {
      if (!(error instanceof AppwriteException && (error.code === 401 || error.code === 404))) {
        throw error;
      }
    }
  }
  await account.get().catch(async (error: unknown) => {
    if (!(error instanceof AppwriteException && error.code === 401)) {
      throw error;
    }
    await account.createAnonymousSession();
  });
  const created = await account.createPushTarget({ targetId: ID.unique(), identifier: token, providerId });
  await SecureStore.setItemAsync(targetKey, created.$id);
  return created.$id;
}

/** The subscriber shares the target's ID, so subscribing twice is a 409. */
async function subscribe(targetId: string): Promise<void> {
  await messaging.createSubscriber({ topicId, subscriberId: targetId, targetId }).catch(ignore(409));
}

function ignore(...codes: number[]) {
  return (error: unknown) => {
    if (!(error instanceof AppwriteException && codes.includes(error.code))) {
      throw error;
    }
  };
}
