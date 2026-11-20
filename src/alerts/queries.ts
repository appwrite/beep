import { queryOptions, skipToken } from '@tanstack/react-query';

import { firstDay } from '@/alerts/activity';
import { listAlerts, listAlertsSince, listMonitors, loadMonitorHistory } from '@/alerts/api';
import type { Monitor } from '@/alerts/model';
import type { ProjectScope } from '@/appwrite/client';

export const alertsQuery = (organizationId: string | null) =>
  queryOptions({
    queryKey: ['alerts', organizationId],
    queryFn: () => listAlerts(organizationId ?? ''),
    enabled: organizationId !== null,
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
    queryKey: ['monitorHistory', monitor?.$id],
    queryFn: project === null || monitor === undefined ? skipToken : () => loadMonitorHistory(project, monitor),
    staleTime: 5 * 60_000,
  });
