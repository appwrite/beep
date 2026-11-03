// `beep` is the app's link scheme; `appwrite-callback-console` only receives the OAuth redirect.
// Expo Linking warns about the second scheme while expo-router loads, so this runs first.
const { LogBox } = require('react-native');

LogBox.ignoreLogs(['Linking found multiple possible URI schemes']);

require('expo-router/entry');
