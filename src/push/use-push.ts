import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { useEffect } from 'react';

import { track } from '@/analytics/tracker';
import { queryClient } from '@/query/provider';
import { register, registerDevice } from '@/push/device';
import { showingScreens, takeHandOff } from '@/push/handoff';
import { type AlertPush, readPush } from '@/push/payload';

/** Opens the alert a tapped push names, at `beep://alerts/<alertId>`. */
function open(notification: Notifications.Notification) {
  const push = readPush(notification);
  if (push !== null) {
    openPush(push);
  }
}

function openPush(push: AlertPush) {
  // Out of any open sheet first, so an alert tapped while Settings is open doesn't open inside it.
  if (router.canDismiss()) {
    router.dismissAll();
  }
  router.navigate(
    {
      pathname: '/alerts/[id]',
      params: {
        id: push.alertId,
        organizationId: push.organizationId,
        url: push.url,
        token: push.unsubscribeToken,
        ...(push.outcome === undefined ? {} : { outcome: push.outcome }),
      },
    },
    // A push can land before the Alerts tab has opened; the anchor puts its list under the alert.
    { withAnchor: true },
  );
  track('push_opened', {
    path: '/alerts/:id',
    props: { status: push.status, ...(push.outcome && { outcome: push.outcome }) },
  });
  Notifications.clearLastNotificationResponse();
}

/**
 * While signed in: registers this device for pushes once it has permission (Home explains before asking),
 * follows token rotation, and routes taps on a push to its alert, including the tap that launched the app.
 */
export function usePush() {
  useEffect(() => {
    registerDevice(false).catch((error: Error) => console.warn('Push registration failed:', error.message));

    const rotation = Notifications.addPushTokenListener(({ data }) => {
      register(String(data)).catch((error: Error) => console.warn('Push token update failed:', error.message));
    });

    showingScreens();
    const handed = takeHandOff();
    if (handed !== null) {
      openPush(handed);
    }

    const launch = Notifications.getLastNotificationResponse();
    if (launch !== null && launch.actionIdentifier === Notifications.DEFAULT_ACTION_IDENTIFIER) {
      open(launch.notification);
    }

    const taps = Notifications.addNotificationResponseReceivedListener((response) => {
      if (response.actionIdentifier === Notifications.DEFAULT_ACTION_IDENTIFIER) {
        open(response.notification);
      }
    });

    // A push means the alert list has moved on, whichever screen is showing.
    const received = Notifications.addNotificationReceivedListener(() => {
      queryClient.invalidateQueries({ queryKey: ['alerts'] });
    });

    return () => {
      rotation.remove();
      received.remove();
      taps.remove();
    };
  }, []);
}
