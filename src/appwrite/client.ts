import 'react-native-url-polyfill/auto';

import { Account, Client } from 'react-native-appwrite';

/** Beep signs in to Appwrite Cloud's console project only; there is no server switcher. The variable is for testing against staging. */
const origin = process.env.EXPO_PUBLIC_CLOUD_ORIGIN ?? 'https://cloud.appwrite.io';

export const endpoint = `${origin}/v1`;
export const consoleUrl = `${origin}/console`;
export const bundleId = 'io.appwrite.beep';

export const client = new Client().setEndpoint(endpoint).setProject('console').setPlatform(bundleId);

export const account = new Account(client);

/** Development only: serves a signed-in demo account and sample data, so the app runs without a console session. */
export const demo = __DEV__ && process.env.EXPO_PUBLIC_DEMO === '1';

/**
 * Calls a console route the client SDK has no method for, the way the console does.
 */
export function call<T>(method: 'get' | 'post', path: string, payload: Record<string, unknown> = {}): Promise<T> {
  const headers: Record<string, string> = { 'X-Appwrite-Project': 'console' };
  if (method !== 'get') {
    headers['content-type'] = 'application/json';
  }
  return client.call(method, new URL(endpoint + path), headers, payload) as Promise<T>;
}
