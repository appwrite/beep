import 'react-native-url-polyfill/auto';

import { Linking } from 'react-native';
import { Account, AppwriteException, Client } from 'react-native-appwrite';

import { endpoint } from '@/appwrite/urls';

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

/** Development only: serves a signed-in demo account and sample data, so the app runs without a console session. */
export const demo = __DEV__ && process.env.EXPO_PUBLIC_DEMO === '1';

/** A project's routes live on its region's host and take the console session in admin mode. */
export type ProjectScope = { id: string; region: string };

/** `/organization/*` routes act on the organization named by `X-Appwrite-Organization`, on the global host. */
export type OrganizationScope = { organizationId: string };

/**
 * Calls a route the client SDK has no method for, the way the console does: console routes on the global
 * host, organization routes there with the organization's header, and project routes on the project's
 * regional host.
 */
export function call<T>(
  method: 'get' | 'post' | 'put' | 'patch' | 'delete',
  path: string,
  payload: Record<string, unknown> = {},
  scope?: ProjectScope | OrganizationScope,
): Promise<T> {
  const project = scope !== undefined && 'region' in scope ? scope : undefined;
  const headers: Record<string, string> =
    project === undefined
      ? { 'X-Appwrite-Project': 'console' }
      : { 'X-Appwrite-Project': project.id, 'X-Appwrite-Mode': 'admin' };
  if (scope !== undefined && 'organizationId' in scope) {
    headers['X-Appwrite-Organization'] = scope.organizationId;
  }
  if (method !== 'get') {
    headers['content-type'] = 'application/json';
  }
  // A project in the `default` region, or one from before regions, has no regional host and lives on the global one.
  const regional = project !== undefined && project.region !== '' && project.region !== 'default';
  const base = regional ? endpoint.replace('://', `://${project.region}.`) : endpoint;
  return client.call(method, new URL(base + path), headers, payload) as Promise<T>;
}

/**
 * Changes a resource with PATCH, the way newer servers update monitors and escalations, and with PUT on a server that
 * still has only that route for it. Both take the same partial body, so installed builds work before and after the
 * server moves.
 */
export async function update<T>(
  path: string,
  payload: Record<string, unknown>,
  scope?: ProjectScope | OrganizationScope,
): Promise<T> {
  try {
    return await call<T>('patch', path, payload, scope);
  } catch (error) {
    if (isUnavailable(error) || (error instanceof AppwriteException && error.code === 405)) {
      return call<T>('put', path, payload, scope);
    }
    throw error;
  }
}

/** The server has no such route, as on a deployment from before a feature. */
export function isUnavailable(error: unknown): boolean {
  return error instanceof AppwriteException && error.code === 404 && error.type === 'general_route_not_found';
}

/** The session is fine but its role can't read this, such as a developer asking for billing. */
export function isForbidden(error: unknown): boolean {
  return error instanceof AppwriteException && (error.code === 401 || error.code === 403);
}
