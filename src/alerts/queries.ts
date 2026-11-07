import { queryOptions } from '@tanstack/react-query';

import { countMonitors, listAlerts } from '@/alerts/api';

export const alertsQuery = (organizationId: string | null) =>
  queryOptions({
    queryKey: ['alerts', organizationId],
    queryFn: () => listAlerts(organizationId ?? ''),
    enabled: organizationId !== null,
  });

export const monitorsQuery = (organizationId: string | null) =>
  queryOptions({
    queryKey: ['monitors', organizationId],
    queryFn: () => countMonitors(organizationId ?? ''),
    enabled: organizationId !== null,
  });
