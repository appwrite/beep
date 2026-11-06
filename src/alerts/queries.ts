import { queryOptions } from '@tanstack/react-query';

import { listAlerts } from '@/alerts/api';

export const alertsQuery = (organizationId: string | null) =>
  queryOptions({
    queryKey: ['alerts', organizationId],
    queryFn: () => listAlerts(organizationId ?? ''),
    enabled: organizationId !== null,
  });
