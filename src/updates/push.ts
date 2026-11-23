import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { Account, AppwriteException, Client, ExecutionMethod, Functions, ID, Messaging } from 'react-native-appwrite';

import { bundleId, account as consoleAccount, demo } from '@/appwrite/client';

/**
 * Product update pushes come from Beep's own Appwrite project through Appwrite Messaging. Each install signs in to it
 * as the console user it's signed in as, registers its push token and subscribes to the `changelog` topic.
 */
const client = new Client().setEndpoint('https://fra.cloud.appwrite.io/v1').setProject('beep').setPlatform(bundleId);
const account = new Account(client);
const messaging = new Messaging(client);
const functions = new Functions(client);

const topicId = 'changelog';
const targetKey = 'updatesTarget';
const enabledKey = 'productUpdates';
const providerId = Platform.OS === 'ios' ? 'apns' : 'fcm';

/**
 * Whether product updates are on for the signed-in console user, on all their devices. On until turned off. The
 * setting lives in their `beep` user's prefs; the copy on this device answers before sign-in and in demo mode.
 */
export async function productUpdates(): Promise<boolean> {
  if (!demo) {
    try {
      // Signed in first, so Settings shows the account's setting even before this install has registered.
      return await enqueue(async () => {
        await signIn();
        return accountSetting();
      });
    } catch (error) {
      console.warn('Product updates setting unavailable:', (error as Error).message);
    }
  }
  return (await SecureStore.getItemAsync(enabledKey)) !== 'off';
}

let queue: Promise<void> = Promise.resolve();

/** Runs `task` after every earlier registration, setting change and sign-out, so none of them interleave. */
function enqueue<T>(task: () => Promise<T>): Promise<T> {
  const run = queue.then(task, task);
  queue = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

/**
 * Registers this install's push token with Beep's project, subscribed unless product updates are off. One at a time:
 * the first registration and the token listener run together, and a second sign-in would replace the session that
 * owns the target, so subscribing it would fail.
 */
export function registerUpdates(token: string): Promise<void> {
  return enqueue(() => register(token));
}

/** Each launch brings this device in line with the account's setting, which another device may have changed. */
async function register(token: string): Promise<void> {
  if (demo) {
    return;
  }
  const targetId = await target(token);
  await follow(targetId, await accountSetting());
}

/** Turns product updates on or off for the console user everywhere: this device now, the others on their next launch. */
export function setProductUpdates(enabled: boolean): Promise<void> {
  return enqueue(async () => {
    await SecureStore.setItemAsync(enabledKey, enabled ? 'on' : 'off');
    if (demo) {
      return;
    }
    await signIn();
    const prefs = await account.getPrefs();
    await account.updatePrefs({ prefs: { ...prefs, productUpdates: enabled } });
    const targetId = await SecureStore.getItemAsync(targetKey);
    if (targetId !== null) {
      await follow(targetId, enabled);
    }
  });
}

/**
 * What became of a setup push: APNs or FCM took it for this device, refused it (a stale or foreign token), or hadn't
 * answered yet.
 */
export type Delivery = 'delivered' | 'rejected' | 'pending';

const deliveries: Record<number, Delivery> = { 200: 'delivered', 502: 'rejected', 504: 'pending' };

/**
 * Has Beep's `setup` function push this install, the way an alert arrives, about five seconds from now so there's time
 * to lock the phone. The run is asynchronous, so it carries on while the app is suspended; its status code says what
 * APNs or FCM made of the push, and is read once the app is back.
 */
export async function sendSetupPush(critical: boolean): Promise<Delivery> {
  const executionId = await enqueue(async () => {
    await signIn();
    const targetId = await SecureStore.getItemAsync(targetKey);
    if (targetId === null) {
      throw new Error('This device isn’t registered for notifications yet. Allow notifications and try again.');
    }
    const execution = await functions.createExecution({
      functionId: 'setup',
      body: JSON.stringify({ targetId, critical }),
      async: true,
      method: ExecutionMethod.POST,
    });
    return execution.$id;
  });
  // The run takes about five seconds before the push and up to ten waiting for its delivery.
  for (let attempt = 0; attempt < 30; attempt++) {
    await new Promise((resolve) => setTimeout(resolve, 1000));
    const execution = await functions.getExecution({ functionId: 'setup', executionId });
    if (execution.status === 'completed' || execution.status === 'failed') {
      const delivery = deliveries[execution.responseStatusCode];
      if (delivery === undefined) {
        throw new Error(`The test notification couldn’t be sent (HTTP ${execution.responseStatusCode}).`);
      }
      return delivery;
    }
  }
  return 'pending';
}

/** The account's setting, from its prefs, remembered on this device until sign-out. */
async function accountSetting(): Promise<boolean> {
  const prefs = (await account.getPrefs()) as Record<string, unknown>;
  const enabled = prefs.productUpdates !== false;
  await SecureStore.setItemAsync(enabledKey, enabled ? 'on' : 'off');
  return enabled;
}

async function follow(targetId: string, enabled: boolean): Promise<void> {
  if (enabled) {
    await subscribe(targetId);
    return;
  }
  await messaging.deleteSubscriber({ topicId, subscriberId: targetId }).catch(ignore(404));
}

/**
 * Signing out of Beep stops product updates too: deleting the target removes its subscription. It waits for a
 * registration in flight, which could otherwise sign in again after this.
 */
export function forgetUpdates(): Promise<void> {
  return enqueue(forget);
}

async function forget(): Promise<void> {
  // The switch belongs to the account signing out, not to whoever signs in next.
  await SecureStore.deleteItemAsync(enabledKey);
  const targetId = await SecureStore.getItemAsync(targetKey);
  if (demo) {
    await SecureStore.deleteItemAsync(targetKey);
    return;
  }
  // The ID is kept until the server has let go of the target, so a failed delete can be retried.
  if (targetId !== null) {
    await account.deletePushTarget({ targetId }).catch(ignore(401, 404));
    await SecureStore.deleteItemAsync(targetKey);
  }
  await account.deleteSession({ sessionId: 'current' }).catch(ignore(401));
}

/** This install's push target under the console user's own session, moved to a rotated token or created if it's gone. */
async function target(token: string): Promise<string> {
  await signIn();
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
  const created = await account.createPushTarget({ targetId: ID.unique(), identifier: token, providerId });
  await SecureStore.setItemAsync(targetKey, created.$id);
  return created.$id;
}

/**
 * Makes the session the signed-in console user's own. Beep's `session` function checks a console JWT and returns a
 * one-time token for the user with the same ID. A session left by an earlier version (anonymous) or by another
 * console user is signed out first, together with its target, so the device's token is free to register again.
 */
async function signIn(): Promise<void> {
  const person = await consoleAccount.get();
  const current = await account.get().catch((error: unknown) => {
    ignore(401)(error);
    return null;
  });
  if (current?.$id === person.$id) {
    return;
  }
  if (current !== null) {
    const targetId = await SecureStore.getItemAsync(targetKey);
    if (targetId !== null) {
      await account.deletePushTarget({ targetId }).catch(ignore(404));
      await SecureStore.deleteItemAsync(targetKey);
    }
    await account.deleteSession({ sessionId: 'current' });
  }
  const { jwt } = await consoleAccount.createJWT();
  const execution = await functions.createExecution({
    functionId: 'session',
    body: JSON.stringify({ jwt }),
    method: ExecutionMethod.POST,
  });
  if (execution.responseStatusCode !== 200) {
    throw new Error(`Product updates sign-in returned HTTP ${execution.responseStatusCode}`);
  }
  const { userId, secret } = JSON.parse(execution.responseBody) as { userId: string; secret: string };
  await account.createSession({ userId, secret });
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
