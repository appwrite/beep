import { Query } from 'react-native-appwrite';

import { mockBudgetAlerts, mockMonitors, mockProbeAlerts, mockProjectAlerts } from '@/alerts/mock';
import { type Alert, type AlertList, isBudget, type Monitor, type MonitorList } from '@/alerts/model';
import { call, demo } from '@/appwrite/client';

const samples = [...mockBudgetAlerts, ...mockProjectAlerts, ...mockProbeAlerts];

/** The organization's alerts, budget and project alike, newest first. */
export async function listAlerts(organizationId: string): Promise<Alert[]> {
  if (demo) {
    return [...samples].sort((a, b) => b.$createdAt.localeCompare(a.$createdAt));
  }
  const reply = await call<AlertList>('get', `/organizations/${encodeURIComponent(organizationId)}/alerts`, {
    queries: [Query.orderDesc('$createdAt'), Query.limit(100)],
  });
  return reply.alerts;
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
    return recent(samples);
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
  return alerts;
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
  const sample = demo ? samples.find((alert) => alert.$id === alertId) : undefined;
  if (sample !== undefined) {
    return sample;
  }
  return call<Alert>(
    'get',
    `/organizations/${encodeURIComponent(organizationId)}/alerts/${encodeURIComponent(alertId)}`,
  );
}

/**
 * Acknowledges a firing alert for the whole organization, or undoes that. The server refuses a resolved alert
 * with `alert_resolved`, and a member who can read the alert but not change it with a 401.
 */
export async function acknowledgeAlert(organizationId: string, alertId: string, on: boolean): Promise<Alert> {
  const index = demo ? samples.findIndex((alert) => alert.$id === alertId) : -1;
  if (index !== -1) {
    // The sample is replaced, not changed in place: a refetch then hands the query new objects, which it can tell
    // from the ones it holds, so every screen that counts acknowledged alerts sees the change, not just the rows.
    samples[index] = {
      ...samples[index],
      acknowledgedAt: on ? new Date().toISOString() : null,
      acknowledgedBy: on ? 'demo' : '',
      acknowledgedByName: on ? 'You' : '',
    };
    return { ...samples[index] };
  }
  return call<Alert>(
    'patch',
    `/organizations/${encodeURIComponent(organizationId)}/alerts/${encodeURIComponent(alertId)}`,
    { acknowledged: on },
  );
}

/** Stops this monitor's alerts, on email and push, with the token a push carries. */
export async function muteMonitor(unsubscribeToken: string): Promise<void> {
  if (demo) {
    return;
  }
  await call('post', '/console/alerts/unsubscribe', { token: unsubscribeToken, scope: 'monitor' });
}

/** Takes back `muteMonitor`: the monitor's alerts reach this person again, on email and push. */
export async function unmuteMonitor(unsubscribeToken: string): Promise<void> {
  if (demo) {
    return;
  }
  await call('delete', '/console/alerts/unsubscribe', { token: unsubscribeToken, scope: 'monitor' });
}
