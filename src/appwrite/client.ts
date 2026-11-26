import 'react-native-url-polyfill/auto';

import { Client as ConsoleClient, type Payload } from '@appwrite.io/console';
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

/** A project in the `default` region, or one from before regions, has no regional host and lives on the global one. */
function hostOf(project?: ProjectScope): string {
  const regional = project !== undefined && project.region !== '' && project.region !== 'default';
  return regional ? endpoint.replace('://', `://${project.region}.`) : endpoint;
}

/**
 * A console SDK client that sends through Beep's client, so its requests carry the session that client holds (the
 * cookie of an email sign-in, the secret of an OAuth one) and the app's origin, and fail with the same exception.
 * The console client adds what scopes a request: the project, its mode and the organization.
 */
class Console extends ConsoleClient {
  override call(
    method: string,
    url: URL,
    headers: Record<string, string> = {},
    params: Payload = {},
    responseType?: string,
  ): Promise<unknown> {
    const scoped = Object.fromEntries(Object.entries(this.headers).filter(([name]) => !name.startsWith('x-sdk-')));
    return client.call(method, url, { ...scoped, ...headers }, params, responseType);
  }
}

/** For the console SDK's services: console routes on the global host, or an organization's with its header. */
export function consoleClient(scope?: OrganizationScope): ConsoleClient {
  const base = new Console().setEndpoint(endpoint).setProject('console');
  return scope === undefined ? base : base.setOrganization(scope.organizationId);
}

/** For the console SDK's services on a project's routes: its regional host, with the console session in admin mode. */
export function projectClient(project: ProjectScope): ConsoleClient {
  return new Console().setEndpoint(hostOf(project)).setProject(project.id).setMode('admin');
}

/**
 * Calls a route the console SDK isn't used for, the way the console does: console routes on the global host, and
 * project routes on the project's regional host.
 */
export function call<T>(
  method: 'get' | 'post' | 'put' | 'patch' | 'delete',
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
  return client.call(method, new URL(hostOf(project) + path), headers, payload) as Promise<T>;
}

/** The server has no such route, as on a deployment from before a feature. */
export function isUnavailable(error: unknown): boolean {
  return error instanceof AppwriteException && error.code === 404 && error.type === 'general_route_not_found';
}

/** The session is fine but its role can't read this, such as a developer asking for billing. */
export function isForbidden(error: unknown): boolean {
  return error instanceof AppwriteException && (error.code === 401 || error.code === 403);
}
