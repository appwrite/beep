import * as Application from 'expo-application';
import { DeviceType, deviceType, osVersion } from 'expo-device';
import { File, Paths } from 'expo-file-system';
import { Storage } from 'expo-sqlite/kv-store';
import { Platform } from 'react-native';
import { Analytics, Client } from 'react-native-appwrite';

import { bundleId } from '@/appwrite/client';

/**
 * Beep's own usage goes to an analytics property in a project of Appwrite's, not to the console project the
 * app signs in to. The build names it (release builds take these from repository variables), and one that
 * names none, such as a development build, sends nothing. None of them is secret: sending an event needs no
 * session and no key.
 */
const endpoint = process.env.EXPO_PUBLIC_ANALYTICS_ENDPOINT;
const projectId = process.env.EXPO_PUBLIC_ANALYTICS_PROJECT_ID;
const propertyId = process.env.EXPO_PUBLIC_ANALYTICS_PROPERTY_ID;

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

const analytics =
  endpoint && projectId && propertyId
    ? new Analytics(new Client().setEndpoint(endpoint).setProject(projectId).setPlatform(bundleId))
    : null;
if (analytics !== null) {
  analytics.client.headers['User-Agent'] = userAgent();
}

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
  shareWithReceipts();
}

/** Shared with the notification service extension, which reads the same file from it. */
const appGroup = 'group.io.appwrite.beep';

/**
 * Pushes are counted as received by native code that runs without JavaScript: the iOS notification service extension
 * and the Android notifications receiver. This file tells it where to send them; with none, it sends nothing.
 */
function shareWithReceipts(): void {
  try {
    const directory = Platform.OS === 'ios' ? Paths.appleSharedContainers[appGroup] : Paths.document;
    if (directory === undefined) {
      return;
    }
    const file = new File(directory, 'analytics.json');
    if (analytics === null || !propertyId || !isSharing()) {
      if (file.exists) {
        file.delete();
      }
      return;
    }
    file.writeSync(
      JSON.stringify({
        url: `${endpoint}/analytics/properties/${encodeURIComponent(propertyId)}/events`,
        headers: {
          'X-Appwrite-Project': projectId,
          Origin: `appwrite-${Platform.OS}://${bundleId}`,
          'User-Agent': analytics.client.headers['User-Agent'],
        },
        base,
        appVersion: version,
      }),
    );
  } catch {
    // Without the file, receipts just aren't counted.
  }
}

shareWithReceipts();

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
  if (analytics === null || !propertyId || !isSharing()) {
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
