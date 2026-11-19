import 'react-native-url-polyfill/auto';

import { Linking } from 'react-native';
import { Account, AppwriteException, Client, Messaging } from 'react-native-appwrite';

/** Beep signs in to Appwrite Cloud's console project only; there is no server switcher. The variable is for testing against staging. */
const origin = process.env.EXPO_PUBLIC_CLOUD_ORIGIN ?? 'https://cloud.appwrite.io';

export const endpoint = `${origin}/v1`;
export const consoleUrl = `${origin}/console`;

/**
 * Opens the console in the system browser, where the person is usually signed in already. An in-app browser
 * keeps its own cookies on iOS, so it asks them to sign in every time.
 */
export function openConsole(url: string): Promise<void> {
  return Linking.openURL(url);
}
export const bundleId = 'io.appwrite.beep';

export const client = new Client().setEndpoint(endpoint).setProject('console').setPlatform(bundleId);

export const account = new Account(client);

export const messaging = new Messaging(client);

/** Development only: serves a signed-in demo account and sample data, so the app runs without a console session. */
export const demo = __DEV__ && process.env.EXPO_PUBLIC_DEMO === '1';

/** A project's routes live on its region's host and take the console session in admin mode. */
export type ProjectScope = { id: string; region: string };

/**
 * Calls a route the client SDK has no method for, the way the console does: console routes on the global
 * host, project routes on the project's regional host.
 */
export function call<T>(
  method: 'get' | 'post' | 'patch' | 'delete',
  path: string,
  payload: Record<string, unknown> = {},
  project?: ProjectScope,
): Promise<T> {
  const headers: Record<string, string> =
    project === undefined
      ? { 'X-Appwrite-Project': 'console' }
      : { 'X-Appwrite-Project': project.id, 'X-Appwrite-Mode': 'admin' };
  if (method !== 'get') {
    headers['content-type'] = 'application/json';
  }
  const base = project === undefined ? endpoint : endpoint.replace('://', `://${project.region}.`);
  return client.call(method, new URL(base + path), headers, payload) as Promise<T>;
}

/** The session is fine but its role can't read this, such as a developer asking for billing. */
export function isForbidden(error: unknown): boolean {
  return error instanceof AppwriteException && (error.code === 401 || error.code === 403);
}
