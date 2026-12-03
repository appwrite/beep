import * as Notifications from 'expo-notifications';
import { Redirect, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { Platform } from 'react-native';

import { formatComparison } from '@/alerts/format';
import { mockBudgetAlerts, mockMonitors, mockProbeAlerts, mockProjectAlerts } from '@/alerts/mock';
import { type Alert, isBudget, projectOf } from '@/alerts/model';
import { isProbe, probeLabel, probeTarget } from '@/alerts/probe';
import { type Severity, severityLabels, severityOf } from '@/alerts/severity';
import { demo } from '@/appwrite/client';
import { categories } from '@/push/categories';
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
    const alert = [...mockProjectAlerts, ...mockBudgetAlerts, ...mockProbeAlerts].find(
      (entry) => entry.$id === alertId,
    );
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
        body: isProbe(alert) ? probeBody(alert, resolved, where) : `${formatComparison(alert)} · ${where}`,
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
        ...(Platform.OS === 'ios' ? { categoryIdentifier: category(resolved, severityOf(alert)) } : {}),
      },
      trigger: Platform.OS === 'android' ? { channelId: channels.alerts } : null,
    }).catch((error: Error) => console.warn('Demo push failed:', error.message));
  }, [alertId, status]);

  return <Redirect href="/" />;
}

/** The buttons the service extension gives a server push of this status and level. */
function category(resolved: boolean, severity: Severity): string {
  if (resolved) {
    return categories.resolved;
  }
  return severity === 'critical' ? categories.critical : categories.firing;
}

/** The server's wording for a probe's push: `The HTTP check of https://… failed: unexpected status code (503).` */
function probeBody(alert: Alert, resolved: boolean, where: string): string {
  const monitor = mockMonitors.find((entry) => entry.$id === alert.monitorId);
  const target =
    monitor === undefined ? alert.name : monitor.type === 'http' ? (monitor.url ?? '') : probeTarget(monitor);
  const check = `The ${probeLabel(alert.type)} check of ${target}`;
  if (resolved) {
    return `${check} passes again. ${where}`;
  }
  // Mid-sentence, as the server words it; `TLS` keeps its capitals.
  const label = formatComparison(alert);
  const found = label.startsWith('TLS') ? label : label.charAt(0).toLowerCase() + label.slice(1);
  const code = monitor?.code == null ? '' : ` (${monitor.code})`;
  return `${check} failed: ${found}${code}. ${where}`;
}
