import { NativeModule, requireOptionalNativeModule } from 'expo';
import * as Application from 'expo-application';

import { bundleId } from '@/appwrite/client';

declare class PlayUpdateModule extends NativeModule<{ onDownloaded: () => void }> {
  getStatus(): Promise<'none' | 'available' | 'downloaded'>;
  /** Shows Google Play's own prompt, which the person can turn down. */
  start(): Promise<void>;
  /** Installs a downloaded update, which restarts the app. */
  restart(): Promise<void>;
}

export type PlayUpdate = Pick<PlayUpdateModule, 'getStatus' | 'start' | 'restart'>;

/** Null where Google Play can't update the app: iOS, development builds and the preview APK, a package of its own. */
export const play =
  !__DEV__ && Application.applicationId === bundleId
    ? requireOptionalNativeModule<PlayUpdateModule>('BeepPlayUpdate')
    : null;
