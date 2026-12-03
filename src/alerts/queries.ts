import { type QueryClient, queryOptions, skipToken } from '@tanstack/react-query';

import { firstDay } from '@/alerts/activity';
import { getAlert, listAlerts, listAlertsSince, listMonitors, listResolved, loadMonitorHistory } from '@/alerts/api';
import { stripDays } from '@/alerts/uptime-strip';
import type { Monitor } from '@/alerts/model';
import { type Range, rangeStart } from '@/alerts/timeline';
import type { ProjectScope } from '@/appwrite/client';

export const alertsQuery = (organizationId: string | null) =>
  queryOptions({
    queryKey: ['alerts', organizationId],
    queryFn: () => listAlerts(organizationId ?? ''),
    enabled: organizationId !== null,
  });

/**
 * The resolved alerts a history range covers. Keyed under `alerts` and the organization, so whatever refreshes the
 * organization's alerts refreshes the history too. Read only while the history shows.
 */
export const historyQuery = (organizationId: string | null, range: Range, shown: boolean) =>
  queryOptions({
    queryKey: ['alerts', organizationId, 'history', range],
    queryFn: () => listResolved(organizationId ?? '', rangeStart(range)),
    enabled: organizationId !== null && shown,
  });

/**
 * One alert as the server has it now. Keyed under `alerts` and the organization, so refreshing the organization's
 * alerts, as a push's Acknowledge does, refreshes an open alert too.
 */
export const alertQuery = (organizationId: string, alertId: string) =>
  queryOptions({
    queryKey: ['alerts', organizationId, alertId],
    queryFn: () => getAlert(organizationId, alertId),
    enabled: organizationId !== '',
    staleTime: 0,
  });

/** The alerts the activity chart counts, back to its first day. */
export const activityQuery = (organizationId: string | null) =>
  queryOptions({
    queryKey: ['activity', organizationId],
    queryFn: () => listAlertsSince(organizationId ?? '', firstDay()),
    enabled: organizationId !== null,
  });

export const monitorsQuery = (organizationId: string | null) =>
  queryOptions({
    queryKey: ['monitors', organizationId],
    queryFn: () => listMonitors(organizationId ?? ''),
    enabled: organizationId !== null,
  });

/** The last week of a usage monitor's metric, on the threshold's scale. */
export const monitorHistoryQuery = (project: ProjectScope | null, monitor: Monitor | undefined) =>
  queryOptions({
    // The window decides what each point adds up, so a changed window is a different history. IDs are unique only
    // within a project, so the project is part of the key.
    queryKey: ['monitorHistory', monitor?.projectId, monitor?.$id, monitor?.window],
    queryFn: project === null || monitor === undefined ? skipToken : () => loadMonitorHistory(project, monitor),
    staleTime: 5 * 60_000,
  });

/** The organization's alerts from the last 30 days, which a monitor's screen narrows to its own. */
export const recentAlertsQuery = (organizationId: string | null) =>
  queryOptions({
    queryKey: ['recentAlerts', organizationId],
    queryFn: () => {
      const now = new Date();
      return listAlertsSince(
        organizationId ?? '',
        new Date(now.getFullYear(), now.getMonth(), now.getDate() - (stripDays - 1)),
      );
    },
    enabled: organizationId !== null,
    staleTime: 60_000,
  });

/**
 * Reads an organization's alerts again after one was acknowledged or that was undone, wherever it happened: the
 * server moves its escalation on, which only it knows the timing of.
 */
export function refreshAlerts(client: QueryClient, organizationId: string): Promise<void> {
  return Promise.all([
    client.invalidateQueries({ queryKey: ['alerts', organizationId] }),
    client.invalidateQueries({ queryKey: ['recentAlerts', organizationId] }),
  ]).then(() => undefined);
}
