import { Platform } from 'react-native';

/** What the copy calls this device and its system: “this iPhone” and “iOS Settings”, or “this phone” and “Android Settings”. */
export const deviceName = Platform.OS === 'ios' ? 'iPhone' : 'phone';
export const systemName = Platform.OS === 'ios' ? 'iOS' : 'Android';
