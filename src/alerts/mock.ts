import type { Alert, Monitor } from '@/alerts/model';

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
    severity: 'warning',
    comparator: 'greaterThan',
    peak: fields.value,
    type: 'usage',
    resourceType: 'project',
    resourceId: '',
    notifications: 1,
    acknowledgedAt: null,
    acknowledgedBy: '',
    acknowledgedByName: '',
    ...fields,
    // The server derives the deprecated flag from the severity.
    critical: fields.severity === 'critical',
  };
}

/** Acknowledged by a teammate, so the sample data shows both kinds of firing alert. */
const ada = (minutesAgo: number) => ({
  acknowledgedAt: minutes(minutesAgo),
  acknowledgedBy: 'ada',
  acknowledgedByName: 'Ada',
});

/**
 * Project alerts for development. The organization route returns budget alerts only until it is widened,
 * so development builds add these to what it returns.
 */
export const mockProjectAlerts: Alert[] = [
  alert({
    $id: '6a2f0c1e9b7d4',
    monitorId: 'egress-spike',
    name: 'Egress spike',
    metric: 'network.outbound',
    threshold: 5_000_000_000,
    value: 6_200_000_000,
    peak: 6_900_000_000,
    severity: 'critical',
    resourceId: 'storefront-prod',
    projectName: 'storefront-prod',
    $createdAt: minutes(4),
  }),
  alert({
    $id: '6a2f0c1e9b7d5',
    monitorId: 'function-executions',
    name: 'Function executions',
    severity: 'error',
    metric: 'executions',
    threshold: 100_000,
    value: 412_600,
    peak: 431_900,
    resourceId: 'checkout-api',
    projectName: 'checkout-api',
    notifications: 3,
    $createdAt: minutes(60 * 31),
    ...ada(120),
  }),
  // Two that fired and recovered in the last half hour: with the two firing, a burst that offers a snooze on Home.
  alert({
    $id: '6a2f0c1e9b7de',
    name: 'Write spike',
    metric: 'databases.operations.writes',
    threshold: 2_000_000,
    value: 1_700_000,
    peak: 2_240_000,
    status: 'resolved',
    resourceId: 'storefront-prod',
    projectName: 'storefront-prod',
    $createdAt: minutes(26),
    resolvedAt: minutes(11),
  }),
  alert({
    $id: '6a2f0c1e9b7df',
    name: 'Upload traffic',
    metric: 'network.outbound',
    threshold: 5_000_000_000,
    value: 4_100_000_000,
    peak: 5_300_000_000,
    status: 'resolved',
    resourceId: 'media-uploads',
    projectName: 'media-uploads',
    $createdAt: minutes(21),
    resolvedAt: minutes(7),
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
    ...ada(170),
  }),
  alert({
    $id: '6a2f0c1e9b7d7',
    name: 'Storage almost full',
    severity: 'info',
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
    severity: 'info',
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
  alert({
    $id: '6a2f0c1e9b7d9',
    name: 'Checkout jobs',
    severity: 'error',
    metric: 'executions',
    threshold: 100_000,
    value: 64_000,
    peak: 128_400,
    status: 'resolved',
    resourceId: 'checkout-api',
    projectName: 'checkout-api',
    $createdAt: minutes(60 * 24 * 4),
    resolvedAt: minutes(60 * 24 * 4 - 95),
  }),
  alert({
    $id: '6a2f0c1e9b7da',
    name: 'Image traffic',
    metric: 'network.outbound',
    threshold: 5_000_000_000,
    value: 3_100_000_000,
    peak: 7_400_000_000,
    severity: 'critical',
    status: 'resolved',
    resourceId: 'storefront-prod',
    projectName: 'storefront-prod',
    $createdAt: minutes(60 * 24 * 6),
    resolvedAt: minutes(60 * 24 * 6 - 190),
  }),
  alert({
    $id: '6a2f0c1e9b7db',
    name: 'Order writes',
    metric: 'databases.operations.writes',
    threshold: 2_000_000,
    value: 1_200_000,
    peak: 2_300_000,
    status: 'resolved',
    resourceId: 'storefront-prod',
    projectName: 'storefront-prod',
    $createdAt: minutes(60 * 24 * 9),
    resolvedAt: minutes(60 * 24 * 9 - 40),
  }),
  alert({
    $id: '6a2f0c1e9b7dc',
    name: 'Uploads filling up',
    severity: 'info',
    metric: 'storage',
    threshold: 150_000_000_000,
    value: 118_000_000_000,
    peak: 150_600_000_000,
    status: 'resolved',
    resourceId: 'media-uploads',
    projectName: 'media-uploads',
    $createdAt: minutes(60 * 24 * 9 + 300),
    resolvedAt: minutes(60 * 24 * 9 + 200),
  }),
  alert({
    $id: '6a2f0c1e9b7dd',
    name: 'Trial sign-ups',
    metric: 'users',
    threshold: 5_000,
    value: 2_400,
    peak: 5_600,
    status: 'resolved',
    resourceId: 'checkout-api',
    projectName: 'checkout-api',
    $createdAt: minutes(60 * 24 * 12),
    resolvedAt: minutes(60 * 24 * 12 - 30),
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
    severity: 'critical',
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

function monitor(
  fields: Partial<Monitor> & Pick<Monitor, '$id' | 'name' | 'type' | 'resourceType' | 'resourceId' | 'rules'>,
): Monitor {
  return {
    $createdAt: minutes(60 * 24 * 30),
    $updatedAt: minutes(5),
    projectId: '',
    window: 0,
    cooldown: 300,
    enabled: true,
    notify: ['owner'],
    severity: 'warning',
    status: 'ok',
    value: null,
    evaluatedAt: minutes(5),
    alertId: '',
    triggeredAt: null,
    ...fields,
    critical: fields.severity === 'critical',
  };
}

function budget(fields: Partial<Monitor> & Pick<Monitor, '$id' | 'name'>, percent: number): Monitor {
  return monitor({
    type: 'budget',
    resourceType: 'organization',
    resourceId: 'acme',
    rules: [JSON.stringify({ method: 'greaterThanEqual', attribute: 'billing.budgetUsed', values: [percent] })],
    notify: ['owner', 'billing'],
    value: 102.4,
    ...fields,
  });
}

function usage(
  fields: Partial<Monitor> & Pick<Monitor, '$id' | 'name' | 'projectId'>,
  metric: string,
  threshold: number,
): Monitor {
  return monitor({
    type: 'usage',
    resourceType: 'project',
    resourceId: fields.projectId,
    rules: [JSON.stringify({ method: 'greaterThan', attribute: metric, values: [threshold] })],
    ...fields,
  });
}

/** Monitors for demo mode: the budget ones Cloud creates from the budget settings, and some on demo projects. */
export const mockMonitors: Monitor[] = [
  budget(
    {
      $id: 'budget-100',
      name: 'Budget cap reached',
      severity: 'critical',
      status: 'firing',
      alertId: '7b31d8a20f6c1',
      triggeredAt: minutes(18),
    },
    100,
  ),
  budget({ $id: 'budget-90', name: 'Budget 90% used', enabled: false }, 90),
  budget({ $id: 'budget-75', name: 'Budget 75% used', status: 'firing', triggeredAt: minutes(60 * 30) }, 75),
  usage(
    {
      $id: 'egress-spike',
      name: 'Egress spike',
      projectId: 'storefront-prod',
      window: 86_400,
      severity: 'critical',
      status: 'firing',
      value: 6_200_000_000,
      alertId: '6a2f0c1e9b7d4',
      triggeredAt: minutes(4),
    },
    'network.outbound',
    5_000_000_000,
  ),
  // Past its threshold for longer than its window: the project's usual level, not a spike.
  usage(
    {
      $id: 'function-executions',
      name: 'Function executions',
      severity: 'error',
      projectId: 'checkout-api',
      window: 86_400,
      status: 'firing',
      value: 412_600,
      alertId: '6a2f0c1e9b7d5',
      triggeredAt: minutes(60 * 31),
    },
    'executions',
    100_000,
  ),
  usage(
    {
      $id: 'storage-almost-full',
      name: 'Storage almost full',
      projectId: 'media-uploads',
      window: 3600,
      severity: 'info',
    },
    'storage',
    150_000_000_000,
  ),
];
