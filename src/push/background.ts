import * as Notifications from 'expo-notifications';
import * as TaskManager from 'expo-task-manager';

import { handleAction, opens, registerCategories } from '@/push/actions';
import { handOff, hasScreens } from '@/push/handoff';
import { readNotification, readReadPush, readTaskData } from '@/push/payload';
import { dismissAlerts } from '@/push/tray';

/**
 * Runs an alert push's buttons wherever the press lands, from the app's entry so it's ready before any screen:
 * - Android hands a press to this task when the app is in the background or not running, in a headless runtime.
 * - Listeners get presses while the app runs, and on iOS when the press launched the app in the background.
 * A press can reach both, so `handleAction` runs each once.
 *
 * Both platforms also hand this task every push that arrives, even with the app not running for a silent one: a read
 * push takes down the alerts it names here, and anything else is left to the listeners. iOS never hands it a press.
 */
export const actionTask = 'beep-push-action';

TaskManager.defineTask<Record<string, unknown>>(actionTask, async ({ data, error }) => {
  if (error !== null || data === undefined) {
    return;
  }
  if ('actionIdentifier' in data) {
    await handleAction(data as unknown as Notifications.NotificationResponse);
    return;
  }
  const read = readReadPush(readTaskData(data));
  if (read !== null) {
    await dismissAlerts(read.alertIds);
  }
});

function respond(response: Notifications.NotificationResponse | null) {
  if (response === null) {
    return;
  }
  if (opens(response)) {
    // A runtime with screens opens the tap in `usePush`; one without leaves it for the runtime the tap starts.
    const push = readNotification(response.notification);
    if (!hasScreens() && push !== null) {
      handOff(push);
    }
    return;
  }
  handleAction(response).catch((error: Error) => console.warn('Push action failed:', error.message));
}

Notifications.registerTaskAsync(actionTask).catch((error: Error) =>
  console.warn('Push task registration failed:', error.message),
);

registerCategories().catch((error: Error) => console.warn('Push categories failed:', error.message));
Notifications.addNotificationResponseReceivedListener(respond);
// Cleared once read, so a later launch doesn't find it again after `handleAction` has forgotten it ran.
const launch = Notifications.getLastNotificationResponse();
if (launch !== null && !opens(launch)) {
  respond(launch);
  Notifications.clearLastNotificationResponse();
}
