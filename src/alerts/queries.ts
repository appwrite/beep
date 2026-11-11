import { queryOptions } from '@tanstack/react-query';

import { firstDay } from '@/alerts/activity';
import { listAlerts, listAlertsSince, listMonitors } from '@/alerts/api';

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
