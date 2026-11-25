import { Query } from 'react-native-appwrite';

import { isGauge } from '@/alerts/format';
import { mockBudgetAlerts, mockMonitors, mockProbeAlerts, mockProjectAlerts } from '@/alerts/mock';
import {
  type Alert,
  type AlertList,
  type AlertReply,
  conditionOf,
  isBudget,
  type Monitor,
  type MonitorList,
  withCondition,
  withThreshold,
} from '@/alerts/model';
import { isProbe } from '@/alerts/probe';
import { call, demo, type ProjectScope, update } from '@/appwrite/client';
import { mockEscalations } from '@/escalations/mock';
import { loadHourly } from '@/usage/project';
import { earliest, type Point, roll, steps } from '@/usage/series';

const samples = [...mockBudgetAlerts, ...mockProjectAlerts, ...mockProbeAlerts];

/**
 * The organization's alerts, budget and project alike, newest first: every one still firing, however old, and the
 * latest hundred besides. Paging through every resolved alert ever raised would cost a request per hundred on each
 * refresh.
 */
export async function listAlerts(organizationId: string): Promise<Alert[]> {
  if (demo) {
    return [...samples].sort((a, b) => b.$createdAt.localeCompare(a.$createdAt));
  }
  const path = `/organizations/${encodeURIComponent(organizationId)}/alerts`;
  const [firing, latest] = await Promise.all([
    listAll<AlertList, Alert>(path, [Query.equal('status', 'firing'), Query.orderDesc('$createdAt')], (reply) =>
      reply.alerts.map(withCondition),
    ),
    call<AlertList>('get', path, { queries: [Query.orderDesc('$createdAt'), Query.limit(page)] }),
  ]);
  const byId = new Map([...latest.alerts.map(withCondition), ...firing].map((alert) => [alert.$id, alert]));
  return [...byId.values()].sort((a, b) => b.$createdAt.localeCompare(a.$createdAt));
}

/** Every alert the organization fired since `since`, as the history a chart of days needs. */
export async function listAlertsSince(organizationId: string, since: Date): Promise<Alert[]> {
  const from = since.toISOString();
  if (demo) {
    return samples.filter((alert) => alert.$createdAt >= from);
  }
  return listAll<AlertList, Alert>(
    `/organizations/${encodeURIComponent(organizationId)}/alerts`,
    [Query.greaterThanEqual('$createdAt', from), Query.orderDesc('$createdAt')],
    (reply) => reply.alerts.map(withCondition),
  );
}

/**
 * Resolved alerts that fired since `since`, or every one ever when it's null, newest first: the history a range asks
 * for, read in full rather than from the latest hundred `listAlerts` keeps.
 */
export async function listResolved(organizationId: string, since: Date | null): Promise<Alert[]> {
  const from = since?.toISOString() ?? '';
  if (demo) {
    return samples
      .filter((alert) => alert.status === 'resolved' && alert.$createdAt >= from)
      .sort((a, b) => b.$createdAt.localeCompare(a.$createdAt));
  }
  return listAll<AlertList, Alert>(
    `/organizations/${encodeURIComponent(organizationId)}/alerts`,
    [
      Query.equal('status', 'resolved'),
      ...(since === null ? [] : [Query.greaterThanEqual('$createdAt', from)]),
      Query.orderDesc('$createdAt'),
    ],
    (reply) => reply.alerts.map(withCondition),
  );
}

const page = 100;

/** Reads a list a page at a time, after the last entry of the page before, until a page comes back short. */
async function listAll<Reply, Entry extends { $id: string }>(
  path: string,
  queries: string[],
  entries: (reply: Reply) => Entry[],
): Promise<Entry[]> {
  const all: Entry[] = [];
  let cursor: string | null = null;
  do {
    const reply: Reply = await call<Reply>('get', path, {
      queries: [...queries, Query.limit(page), ...(cursor === null ? [] : [Query.cursorAfter(cursor)])],
    });
    const found = entries(reply);
    all.push(...found);
    cursor = found.length === page ? found[page - 1].$id : null;
  } while (cursor !== null);
  return all;
}

/** What the organization watches, budget monitors first, so an empty history can tell "nothing set" from "nothing fired". */
export async function listMonitors(organizationId: string): Promise<Monitor[]> {
  if (demo) {
    // A copy, as a server reply would be: a cached list that is the mock array itself changes in place when a
    // threshold does, so the query sees no change and screens keep showing the old threshold.
    return [...mockMonitors];
  }
  const monitors = await listAll<MonitorList, Monitor>(
    `/organizations/${encodeURIComponent(organizationId)}/monitors`,
    [],
    (reply) => reply.monitors,
  );
  return monitors.sort((a, b) => Number(isBudget(b)) - Number(isBudget(a)));
}

export async function getAlert(organizationId: string, alertId: string): Promise<Alert> {
  const sample = demo ? samples.find((alert) => alert.$id === alertId) : undefined;
  if (sample !== undefined) {
    return sample;
  }
  return withCondition(
    await call<AlertReply>(
      'get',
      `/organizations/${encodeURIComponent(organizationId)}/alerts/${encodeURIComponent(alertId)}`,
    ),
  );
}

/**
 * Acknowledges a firing alert for the whole organization, or undoes that. The server refuses a resolved alert
 * with `alert_resolved`, and a member who can read the alert but not change it with a 401.
 *
 * `seen` is the acknowledgement the person pressed on, from a screen that may be out of date. The alert is read again
 * first, and if someone acknowledged it or took that back since, it comes back as it is now, unchanged: undoing must
 * not take back someone else's acknowledgement, nor acknowledging put the person's name over theirs. A change made
 * between that read and the write can still be overwritten: the route takes no version to check against.
 */
export async function acknowledgeAlert(
  organizationId: string,
  alertId: string,
  on: boolean,
  seen?: string | null,
): Promise<Alert> {
  const index = demo ? samples.findIndex((alert) => alert.$id === alertId) : -1;
  if (index !== -1) {
    // The sample is replaced, not changed in place: a refetch then hands the query new objects, which it can tell
    // from the ones it holds, so every screen that counts acknowledged alerts sees the change, not just the rows.
    samples[index] = {
      ...samples[index],
      acknowledgedAt: on ? new Date().toISOString() : null,
      acknowledgedBy: on ? 'demo' : '',
      acknowledgedByName: on ? 'You' : '',
      ...demoEscalation(samples[index], organizationId, on),
    };
    return { ...samples[index] };
  }
  if (seen !== undefined) {
    const current = await getAlert(organizationId, alertId);
    if ((current.acknowledgedAt ?? null) !== (seen ?? null)) {
      return current;
    }
  }
  return withCondition(
    await call<AlertReply>(
      'patch',
      `/organizations/${encodeURIComponent(organizationId)}/alerts/${encodeURIComponent(alertId)}`,
      { acknowledged: on },
    ),
  );
}

/**
 * What the server does to a demo alert's escalation: acknowledging stops it, and undoing goes on from the next step,
 * due its delay from now, unless every step already went out.
 */
function demoEscalation(alert: Alert, organizationId: string, on: boolean): Partial<Alert> {
  if (!alert.escalationId) {
    return {};
  }
  if (on) {
    return { escalatesAt: null };
  }
  const steps = mockEscalations[organizationId]?.find((entry) => entry.$id === alert.escalationId)?.steps ?? [];
  const next = steps[alert.escalationStep ?? 0];
  return next === undefined || alert.status !== 'firing'
    ? {}
    : { escalatesAt: new Date(Date.now() + next.delay * 1000).toISOString() };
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

/**
 * What Beep changes on a monitor: its rules, for a usage monitor's threshold, whether it's evaluated, or the
 * escalation that notifies its team, empty for none. Its `notify` roles are never sent, so they apply again once the
 * escalation is cleared.
 */
export type MonitorChange = { rules?: string[]; enabled?: boolean; escalationId?: string };

/**
 * Changes a usage or probe monitor in its project, sending only what changed. Budget monitors come from the
 * organization's billing settings and have no route here.
 */
export async function updateMonitor(project: ProjectScope, monitor: Monitor, change: MonitorChange): Promise<Monitor> {
  if (demo) {
    const updated = { ...monitor, ...change };
    const index = mockMonitors.findIndex((entry) => entry.$id === monitor.$id);
    if (index >= 0) {
      mockMonitors[index] = updated;
    }
    return updated;
  }
  const kind = isProbe(monitor) ? monitor.type : 'usage';
  return update<Monitor>(`/monitors/${kind}/${encodeURIComponent(monitor.$id)}`, change, project);
}

/** A usage monitor's rules with a new threshold. Its other rules, which scope it to a resource, go back as they were. */
export function thresholdChange(monitor: Monitor, threshold: number): MonitorChange {
  return { rules: withThreshold(monitor, threshold) };
}

const week = 7 * 86_400_000;

/**
 * The last week of a usage monitor's metric as the monitor reads it, an hour apart: a counter summed over the
 * monitor's window, a gauge's level. A window under an hour gets its share of each hour's events.
 */
export async function loadMonitorHistory(project: ProjectScope, monitor: Monitor): Promise<Point[]> {
  const { metric, threshold } = conditionOf(monitor);
  const gauge = isGauge(metric);
  const hour = steps['1h'];
  const hours = gauge ? 1 : Math.max(1, Math.round(monitor.window / 3600));
  const now = Date.now();
  // A counter's current hour is still filling, so its sums stop before it.
  const end = gauge ? now : Math.floor(now / hour) * hour;
  const start = end - week;
  const from = Math.max(start - (hours - 1) * hour, earliest(now, '1h'));
  const hourly = await loadHourly(project, metric, gauge, from, end, (monitor.value ?? threshold) / hours);
  const share = gauge ? 1 : Math.min(monitor.window / 3600, 1);
  return roll(hourly, hours)
    .filter((point) => point.time >= start)
    .map((point) => ({ time: point.time, value: point.value * share }));
}
