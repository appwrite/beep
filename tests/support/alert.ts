import type { Alert } from '@/alerts/model';

/** An alert in the shape the API returns, firing unless a test says otherwise. */
export function alert(fields: Partial<Alert> = {}): Alert {
  return {
    $id: 'alert-1',
    $createdAt: '2026-11-04T13:00:00.000+00:00',
    $updatedAt: '2026-11-04T13:00:00.000+00:00',
    monitorId: 'monitor-1',
    name: 'Egress spike',
    status: 'firing',
    resolvedAt: null,
    rules: [],
    critical: false,
    metric: 'network.requests',
    comparator: 'greaterThan',
    threshold: 100,
    value: 150,
    peak: 200,
    type: 'usage',
    resourceType: 'project',
    resourceId: 'project-1',
    notifications: 1,
    ...fields,
  } as Alert;
}
