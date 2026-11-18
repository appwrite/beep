import * as Notifications from 'expo-notifications';
import { Redirect, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { Platform } from 'react-native';

import { formatComparison } from '@/alerts/format';
import { mockBudgetAlerts, mockProjectAlerts } from '@/alerts/mock';
import { isBudget, projectOf } from '@/alerts/model';
import { severityLabels, severityOf } from '@/alerts/severity';
import { demo } from '@/appwrite/client';
import { categories } from '@/push/actions';
import { channels } from '@/push/channels';
import { mockOrganizations } from '@/organizations/mock';

/**
 * Demo mode only: `beep://demo-push?alert=<id>` posts a sample alert's push as the server words and shapes it, so the
 * end-to-end flows can press its buttons on a device with no push service. Anywhere else it just goes Home.
 */
export default function DemoPush() {
  const { alert: alertId, status } = useLocalSearchParams<{ alert?: string; status?: string }>();

  useEffect(() => {
    if (!demo) {
      return;
    }
    const alert = [...mockProjectAlerts, ...mockBudgetAlerts].find((entry) => entry.$id === alertId);
    if (alert === undefined) {
      return;
    }
    const resolved = status === 'resolved';
    const where = isBudget(alert) ? 'Organization budget' : alert.projectName || projectOf(alert);
    Notifications.scheduleNotificationAsync({
      identifier: `alert:${alert.$id}`,
      content: {
        // As the server words it: the severity, or that it resolved, then the monitor and where it fired.
        title: `[${resolved ? 'Resolved' : severityLabels[severityOf(alert)]}] ${alert.name} on ${isBudget(alert) ? mockOrganizations[0].name : where}`,
        body: `${formatComparison(alert)} · ${where}`,
        data: {
          type: 'alert',
          status: resolved ? 'resolved' : 'firing',
          severity: severityOf(alert),
          alertId: alert.$id,
          monitorId: alert.monitorId,
          organizationId: mockOrganizations[0].$id,
          projectId: projectOf(alert),
          url: '',
          unsubscribeToken: 'demo',
        },
        // iOS reads a server push's category from the service extension, which local notifications skip; on Android
        // the presentation delegate adds it to both.
        ...(Platform.OS === 'ios' ? { categoryIdentifier: resolved ? categories.resolved : categories.firing } : {}),
      },
      trigger: Platform.OS === 'android' ? { channelId: channels.alerts } : null,
    }).catch((error: Error) => console.warn('Demo push failed:', error.message));
  }, [alertId, status]);

  return <Redirect href="/" />;
}
