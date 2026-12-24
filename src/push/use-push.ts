import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { useEffect } from 'react';

import { track } from '@/analytics/tracker';
import { openConsole } from '@/appwrite/client';
import { opens } from '@/push/actions';
import { queryClient } from '@/query/provider';
import { register, registerDevice } from '@/push/device';
import { showingScreens, takeHandOff } from '@/push/handoff';
import { type Push, readData, readNotification, readReadPush } from '@/push/payload';
import { dismissAlerts } from '@/push/tray';

/** Route a tap after the signed-in navigator is ready. */
export function open(notification: Notifications.Notification) {
  const push = readNotification(notification);
  if (push !== null) {
    openPush(push);
  }
}

function openPush(push: Push) {
  if (push.type === 'billing') {
    void openConsole(push.url);
    Notifications.clearLastNotificationResponse();
    return;
  }
  // Out of any open sheet first, so an alert tapped while Settings is open doesn't open inside it.
  if (router.canDismiss()) {
    router.dismissAll();
  }
  if (push.type === 'changelog') {
    void queryClient.invalidateQueries({ queryKey: ['updates'] });
    router.navigate({ pathname: '/updates/[slug]', params: { slug: push.slug } }, { withAnchor: true });
    // Reported on the screen it opens, like an alert's, rather than through the SDK's pushOpened, which drops the route.
    track('push_opened', { path: '/updates/:slug', props: { ...(push.messageId && { messageId: push.messageId }) } });
    Notifications.clearLastNotificationResponse();
    return;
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
    if (launch !== null && opens(launch)) {
      open(launch.notification);
    }

    const taps = Notifications.addNotificationResponseReceivedListener((response) => {
      if (opens(response)) {
        open(response.notification);
      }
    });

    // Refresh the affected tab even when another screen is showing. Native code counts the push as received, in the
    // foreground too, so it is not tracked here as well.
    const received = Notifications.addNotificationReceivedListener((notification) => {
      const read = readReadPush(readData(notification));
      if (read !== null) {
        dismissAlerts(read.alertIds).catch((error: Error) => console.warn('Read push failed:', error.message));
      }
      queryClient.invalidateQueries({
        queryKey: [readNotification(notification)?.type === 'changelog' ? 'updates' : 'alerts'],
      });
    });

    return () => {
      rotation.remove();
      received.remove();
      taps.remove();
    };
  }, []);
}
