import type { Alert } from '@/alerts/model';

const minutes = (count: number) => new Date(Date.now() - count * 60_000).toISOString();

function alert(fields: Partial<Alert> & Pick<Alert, '$id' | 'name' | 'metric' | 'threshold' | 'value'>): Alert {
  const created = fields.$createdAt ?? minutes(5);
  return {
    $createdAt: created,
    $updatedAt: created,
    monitorId: fields.$id,
    status: 'firing',
    resolvedAt: null,
    rules: [],
    critical: false,
    comparator: 'greaterThan',
    peak: fields.value,
    type: 'usage',
    resourceType: 'project',
    resourceId: '',
    notifications: 1,
    ...fields,
  };
}

/**
 * Project alerts for development. The organization route returns budget alerts only until it is widened,
 * so development builds add these to what it returns.
 */
export const mockProjectAlerts: Alert[] = [
  alert({
    $id: '6a2f0c1e9b7d4',
    name: 'Egress spike',
    metric: 'network.outbound',
    threshold: 5_000_000_000,
    value: 6_200_000_000,
    peak: 6_900_000_000,
    critical: true,
    resourceId: 'storefront-prod',
    projectName: 'storefront-prod',
    $createdAt: minutes(4),
  }),
  alert({
    $id: '6a2f0c1e9b7d5',
    name: 'Function executions',
    metric: 'executions',
    threshold: 100_000,
    value: 124_300,
    resourceId: 'checkout-api',
    projectName: 'checkout-api',
    notifications: 3,
    $createdAt: minutes(52),
  }),
  alert({
    $id: '6a2f0c1e9b7d6',
    name: 'Database writes',
    metric: 'databases.operations.writes',
    threshold: 2_000_000,
    value: 1_400_000,
    peak: 2_600_000,
    status: 'resolved',
    resourceId: 'storefront-prod',
    projectName: 'storefront-prod',
    $createdAt: minutes(190),
    resolvedAt: minutes(140),
  }),
  alert({
    $id: '6a2f0c1e9b7d7',
    name: 'Storage almost full',
    metric: 'storage',
    threshold: 150_000_000_000,
    value: 120_000_000_000,
    peak: 151_200_000_000,
    status: 'resolved',
    resourceId: 'media-uploads',
    projectName: 'media-uploads',
    $createdAt: minutes(60 * 26),
    resolvedAt: minutes(60 * 25),
  }),
  alert({
    $id: '6a2f0c1e9b7d8',
    name: 'Sign-up burst',
    metric: 'users',
    threshold: 5_000,
    value: 3_100,
    peak: 7_420,
    status: 'resolved',
    resourceId: 'checkout-api',
    projectName: 'checkout-api',
    $createdAt: minutes(60 * 50),
    resolvedAt: minutes(60 * 49),
  }),
];

/** Budget alerts for demo mode, as the organization route returns them. */
export const mockBudgetAlerts: Alert[] = [
  alert({
    $id: '7b31d8a20f6c1',
    monitorId: 'budget',
    name: 'Budget at 100%',
    metric: 'budget',
    threshold: 100,
    value: 102.4,
    critical: true,
    type: 'budget',
    resourceType: 'organization',
    resourceId: 'acme',
    $createdAt: minutes(18),
  }),
  alert({
    $id: '7b31d8a20f6c0',
    monitorId: 'budget',
    name: 'Budget at 75%',
    metric: 'budget',
    threshold: 75,
    value: 76.1,
    status: 'resolved',
    type: 'budget',
    resourceType: 'organization',
    resourceId: 'acme',
    $createdAt: minutes(60 * 30),
    resolvedAt: minutes(60 * 6),
  }),
];

export const mockOrganizations = [
  { $id: 'acme', name: 'Acme Inc' },
  { $id: 'personal', name: 'Personal projects' },
];
