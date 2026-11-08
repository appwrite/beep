import { queryOptions } from '@tanstack/react-query';

import { listAlerts, listMonitors } from '@/alerts/api';

export const alertsQuery = (organizationId: string | null) =>
  queryOptions({
    queryKey: ['alerts', organizationId],
    queryFn: () => listAlerts(organizationId ?? ''),
    enabled: organizationId !== null,
  });

export const monitorsQuery = (organizationId: string | null) =>
  queryOptions({
    queryKey: ['monitors', organizationId],
    queryFn: () => listMonitors(organizationId ?? ''),
    enabled: organizationId !== null,
  });
