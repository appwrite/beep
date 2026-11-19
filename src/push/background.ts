import * as Notifications from 'expo-notifications';
import * as TaskManager from 'expo-task-manager';
import { Platform } from 'react-native';

import { handleAction, registerCategories } from '@/push/actions';
import { handOff, hasScreens } from '@/push/handoff';
import { readNotification } from '@/push/payload';

/**
 * Runs an alert push's buttons wherever the press lands, from the app's entry so it's ready before any screen:
 * - Android hands a press to this task when the app is in the background or not running, in a headless runtime.
 * - Listeners get presses while the app runs, and on iOS when the press launched the app in the background.
 * A press can reach both, so `handleAction` runs each once.
 */
export const actionTask = 'beep-push-action';

TaskManager.defineTask<Record<string, unknown>>(actionTask, async ({ data, error }) => {
  if (error !== null || data === undefined || !('actionIdentifier' in data)) {
    return;
  }
  await handleAction(data as unknown as Notifications.NotificationResponse);
});

function respond(response: Notifications.NotificationResponse | null) {
  if (response === null) {
    return;
  }
  if (response.actionIdentifier === Notifications.DEFAULT_ACTION_IDENTIFIER) {
    // A runtime with screens opens the tap in `usePush`; one without leaves it for the runtime the tap starts.
    const push = readNotification(response.notification);
    if (!hasScreens() && push !== null) {
      handOff(push);
    }
    return;
  }
  handleAction(response).catch((error: Error) => console.warn('Push action failed:', error.message));
}

if (Platform.OS === 'android') {
  Notifications.registerTaskAsync(actionTask).catch((error: Error) =>
    console.warn('Push action task registration failed:', error.message),
  );
}

registerCategories().catch((error: Error) => console.warn('Push categories failed:', error.message));
Notifications.addNotificationResponseReceivedListener(respond);
// Cleared once read, so a later launch doesn't find it again after `handleAction` has forgotten it ran.
const launch = Notifications.getLastNotificationResponse();
if (launch !== null && launch.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) {
  respond(launch);
  Notifications.clearLastNotificationResponse();
}
