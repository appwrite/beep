import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { useEffect } from 'react';

import { register, registerDevice } from '@/push/device';
import { readPush } from '@/push/payload';

/** Opens the alert a tapped push names, at `beep://alerts/<alertId>`. */
function open(notification: Notifications.Notification) {
  const push = readPush(notification);
  if (push === null) {
    return;
  }
  // Back to the alerts list first, so an alert tapped while Settings is open doesn't open inside that sheet.
  router.dismissTo('/');
  router.push({
    pathname: '/alerts/[id]',
    params: { id: push.alertId, organizationId: push.organizationId, url: push.url, token: push.unsubscribeToken },
  });
  Notifications.clearLastNotificationResponse();
}

/**
 * While signed in: registers this device for pushes, follows token rotation, and routes taps on a push
 * to its alert, including the tap that launched the app.
 */
export function usePush() {
  useEffect(() => {
    registerDevice().catch((error: Error) => console.warn('Push registration failed:', error.message));

    const rotation = Notifications.addPushTokenListener(({ data }) => {
      register(String(data)).catch((error: Error) => console.warn('Push token update failed:', error.message));
    });

    const launch = Notifications.getLastNotificationResponse();
    if (launch !== null && launch.actionIdentifier === Notifications.DEFAULT_ACTION_IDENTIFIER) {
      open(launch.notification);
    }

    const taps = Notifications.addNotificationResponseReceivedListener((response) => {
      if (response.actionIdentifier === Notifications.DEFAULT_ACTION_IDENTIFIER) {
        open(response.notification);
      }
    });

    return () => {
      rotation.remove();
      taps.remove();
    };
  }, []);
}
