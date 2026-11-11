import { Query } from 'react-native-appwrite';

import { mockBudgetAlerts, mockMonitors, mockProjectAlerts } from '@/alerts/mock';
import { type Alert, type AlertList, isBudget, type Monitor, type MonitorList } from '@/alerts/model';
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

const page = 100;

/**
 * Every alert the organization fired since `since`, a page at a time, as the history a chart of days needs
 * may run past the newest hundred that `listAlerts` reads.
 */
export async function listAlertsSince(organizationId: string, since: Date): Promise<Alert[]> {
  const from = since.toISOString();
  const recent = (alerts: Alert[]) => alerts.filter((alert) => alert.$createdAt >= from);
  if (demo) {
    return recent([...mockBudgetAlerts, ...mockProjectAlerts]);
  }
  const alerts: Alert[] = [];
  let cursor: string | null = null;
  do {
    const reply: AlertList = await call<AlertList>(
      'get',
      `/organizations/${encodeURIComponent(organizationId)}/alerts`,
      {
        queries: [
          Query.greaterThanEqual('$createdAt', from),
          Query.orderDesc('$createdAt'),
          Query.limit(page),
          ...(cursor === null ? [] : [Query.cursorAfter(cursor)]),
        ],
      },
    );
    alerts.push(...reply.alerts);
    cursor = reply.alerts.length === page ? reply.alerts[page - 1].$id : null;
  } while (cursor !== null);
  return __DEV__ ? [...alerts, ...recent(mockProjectAlerts)] : alerts;
}

/** What the organization watches, budget monitors first, so an empty history can tell "nothing set" from "nothing fired". */
export async function listMonitors(organizationId: string): Promise<Monitor[]> {
  if (demo) {
    return mockMonitors;
  }
  const reply = await call<MonitorList>('get', `/organizations/${encodeURIComponent(organizationId)}/monitors`, {
    queries: [Query.limit(100)],
  });
  return [...reply.monitors].sort((a, b) => Number(isBudget(b)) - Number(isBudget(a)));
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
