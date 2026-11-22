import { DeviceType, deviceType } from 'expo-device';
import { Platform } from 'react-native';

const names = {
  [DeviceType.TABLET]: { device: 'iPad', system: 'iPadOS', settings: 'iPadOS Settings' },
  [DeviceType.DESKTOP]: { device: 'Mac', system: 'macOS', settings: 'System Settings' },
};

const apple = (deviceType !== null && names[deviceType as keyof typeof names]) || {
  device: 'iPhone',
  system: 'iOS',
  settings: 'iOS Settings',
};

const { device, system, settings } =
  Platform.OS === 'ios' ? apple : { device: 'phone', system: 'Android', settings: 'Android Settings' };

/** An iPad app running on a Mac, where a sidebar and inline titles fit the window better than an iPad's tab bar. */
export const isMac = Platform.OS === 'ios' && deviceType === DeviceType.DESKTOP;

/** iPhone and iPad screens open with a large title; a Mac window keeps the title in its toolbar. */
export const largeTitles = Platform.OS === 'ios' && !isMac;

/** What the copy calls this device, its system and its settings app: “this Mac”, “macOS” and “System Settings”, or “this phone”, “Android” and “Android Settings”. */
export const deviceName = device;
export const systemName = system;
export const settingsName = settings;
