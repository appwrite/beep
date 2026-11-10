import * as Application from 'expo-application';
import { DeviceType, deviceType, osVersion } from 'expo-device';
import { Storage } from 'expo-sqlite/kv-store';
import { Platform } from 'react-native';
import { Analytics, Client } from 'react-native-appwrite';

import { bundleId } from '@/appwrite/client';

/**
 * Beep's own usage goes to an analytics property in Appwrite's `beep` project, not to the console project
 * the app signs in to. Both IDs are public: sending an event needs no session and no key.
 */
const endpoint = 'https://fra.cloud.appwrite.io/v1';
const projectId = 'beep';
const propertyId = 'beep';

/** Screens are reported as URLs under this base, as the Flutter SDK does, so the hostname is the platform. */
const base = `app://${Platform.OS}`;

const version = Application.nativeApplicationVersion ?? '';

/**
 * React Native's own user agents (`okhttp/4.12.0`, `Beep/1 CFNetwork/… Darwin/…`) name no system the server
 * can read, so this one is shaped the way browsers do it. Android needs `Mobile`, or a phone counts as a tablet.
 */
function userAgent(): string {
  const system = osVersion ?? '';
  const app = `Beep/${version}`;
  if (Platform.OS === 'android') {
    return `${app} (Linux; Android ${system})${deviceType === DeviceType.TABLET ? '' : ' Mobile'}`;
  }
  const underscored = system.replaceAll('.', '_');
  if (deviceType === DeviceType.DESKTOP) {
    return `${app} (Macintosh; Intel Mac OS X ${underscored})`;
  }
  return deviceType === DeviceType.TABLET
    ? `${app} (iPad; CPU OS ${underscored} like Mac OS X)`
    : `${app} (iPhone; CPU iPhone OS ${underscored} like Mac OS X)`;
}

const client = new Client().setEndpoint(endpoint).setProject(projectId).setPlatform(bundleId);
client.headers['User-Agent'] = userAgent();

const analytics = new Analytics(client);

/** Development builds send nothing unless `EXPO_PUBLIC_ANALYTICS=1`, so local runs and tests stay out of the numbers. */
const available = !__DEV__ || process.env.EXPO_PUBLIC_ANALYTICS === '1';

/** The person's choice in Settings, kept on this device so it holds before sign-in too. */
const sharingKey = 'analytics-sharing';

let sharing: boolean | null = null;

export function isSharing(): boolean {
  sharing ??= Storage.getItemSync(sharingKey) !== 'off';
  return sharing;
}

export function setSharing(on: boolean): void {
  sharing = on;
  Storage.setItemSync(sharingKey, on ? 'on' : 'off');
}

type Event = {
  /** The screen it happened on, as a route such as `/projects/:id`. Defaults to the one last viewed. */
  path?: string;
  props?: Record<string, string>;
  engagementTime?: number;
  /** False for measurement that isn't something the person chose to do. */
  interactive?: boolean;
};

let current = '/';

/** Sends one event. Analytics never gets in the app's way: a failure is dropped. */
export function track(name: string, event: Event = {}): void {
  if (!available || !isSharing()) {
    return;
  }
  const props = { appVersion: version, ...event.props };
  analytics
    .createEvent({
      propertyId,
      name,
      url: base + (event.path ?? current),
      engagementTime: event.engagementTime,
      interactive: event.interactive,
      // The endpoint takes props as a flat list of alternating keys and values.
      props: Object.entries(props).flat(),
    })
    .catch(() => undefined);
}

/** Records a screen view. `path` is the route, never the address, so no project or alert ID is sent. */
export function trackScreen(path: string): void {
  current = path;
  track('screen_view', { path });
}
