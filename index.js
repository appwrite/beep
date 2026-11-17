// `beep` is the app's link scheme; `appwrite-callback-console` only receives the OAuth redirect.
// Expo Linking warns about the second scheme while expo-router loads, so this runs first.
const { LogBox } = require('react-native');

LogBox.ignoreLogs(['Linking found multiple possible URI schemes']);

// Alert push buttons, before any screen: a press can start the app in the background with no screen to show.
require('./src/push/background');

require('expo-router/entry');
