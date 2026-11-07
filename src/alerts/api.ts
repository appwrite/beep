import { Query } from 'react-native-appwrite';

import { mockBudgetAlerts, mockProjectAlerts } from '@/alerts/mock';
import type { Alert, AlertList } from '@/alerts/model';
import { call, demo } from '@/appwrite/client';

/**
 * The organization's alerts, newest first. The route returns budget alerts only until the cloud PR that
 * widens it to project alerts lands; development builds add sample project alerts meanwhile.
 */
export async function listAlerts(organizationId: string): Promise<Alert[]> {
  const alerts = demo
    ? mockBudgetAlerts
    : (
        await call<AlertList>('get', `/organizations/${encodeURIComponent(organizationId)}/alerts`, {
          queries: [Query.orderDesc('$createdAt'), Query.limit(100)],
        })
      ).alerts;
  if (!__DEV__) {
    return alerts;
  }
  return [...alerts, ...mockProjectAlerts].sort((a, b) => b.$createdAt.localeCompare(a.$createdAt));
}

/** How many monitors the organization has, so an empty history can tell "nothing set" from "nothing fired". */
export async function countMonitors(organizationId: string): Promise<number> {
  if (demo) {
    return mockBudgetAlerts.length;
  }
  const reply = await call<{ total: number }>('get', `/organizations/${encodeURIComponent(organizationId)}/monitors`, {
    queries: [Query.limit(1)],
  });
  return reply.total;
}

export async function getAlert(organizationId: string, alertId: string): Promise<Alert> {
  const sample = [...mockProjectAlerts, ...(demo ? mockBudgetAlerts : [])].find((alert) => alert.$id === alertId);
  if (__DEV__ && sample !== undefined) {
    return sample;
  }
  return call<Alert>(
    'get',
    `/organizations/${encodeURIComponent(organizationId)}/alerts/${encodeURIComponent(alertId)}`,
  );
}

/** Stops this monitor's alerts, on email and push, with the token a push carries. */
export async function muteMonitor(unsubscribeToken: string): Promise<void> {
  if (demo) {
    return;
  }
  await call('post', '/console/alerts/unsubscribe', { token: unsubscribeToken, scope: 'monitor' });
}
