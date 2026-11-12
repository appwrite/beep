import type { Severity } from '@/alerts/severity';

/**
 * The console's `Alert` model, as `GET /v1/organizations/:organizationId/alerts` returns it. Budget alerts
 * come from organization monitors (`type: 'budget'`, `resourceType: 'organization'`) and measure the
 * share of the budget used, in percent.
 */
export type Alert = {
  $id: string;
  /** When the alert started firing. */
  $createdAt: string;
  $updatedAt: string;
  monitorId: string;
  /** The monitor's name when the alert fired. */
  name: string;
  status: 'firing' | 'resolved';
  /** Null while it fires. */
  resolvedAt: string | null;
  rules: string[];
  /** The monitor's severity when the alert fired. Absent on servers from before severities; read it with `severityOf`. */
  severity?: Severity;
  /** Deprecated by `severity`: whether that severity is `critical`. */
  critical: boolean;
  metric: string;
  comparator: 'greaterThan' | 'greaterThanEqual' | 'lessThan' | 'lessThanEqual';
  threshold: number;
  /** Latest reading while the alert fired. */
  value: number;
  /** Reading furthest past the threshold. */
  peak: number;
  type: string;
  resourceType: string;
  /** The project ID for a project-wide monitor. */
  resourceId: string;
  /** How many times the alert was announced as firing. */
  notifications: number;
  /**
   * When a member acknowledged it, null while nobody has. Shared: everyone who can read the alert sees it, and it
   * keeps firing until its monitor recovers. Absent on servers without acknowledgements.
   */
  acknowledgedAt?: string | null;
  /** Who acknowledged it; empty when an API key did. */
  acknowledgedBy?: string;
  /** Their name when they acknowledged it. */
  acknowledgedByName?: string;
  /** Set on project alerts once the organization route returns them. */
  projectId?: string;
  projectName?: string;
};

export type AlertList = {
  total: number;
  alerts: Alert[];
};

/**
 * The console's `Monitor` model, as `GET /v1/organizations/:organizationId/monitors` returns it. Cloud creates
 * the `budget` monitors from the organization's budget settings; `usage` monitors watch a project.
 */
export type Monitor = {
  $id: string;
  $createdAt: string;
  $updatedAt: string;
  name: string;
  /** Empty for budget monitors. */
  projectId: string;
  /** Query strings that must all hold to fire: one compares the metric with the threshold, others scope it. */
  rules: string[];
  type: string;
  resourceType: string;
  resourceId: string;
  /** Seconds a counter metric is summed over; gauges compare their latest value. */
  window: number;
  cooldown: number;
  /** Whether the monitor is evaluated. */
  enabled: boolean;
  notify: string[];
  /** How urgent its alerts are. Absent on servers from before severities; read it with `severityOf`. */
  severity?: Severity;
  /** Deprecated by `severity`: whether that severity is `critical`. */
  critical: boolean;
  status: 'ok' | 'firing';
  /**
   * The reading at the last evaluation in the metric's unit, percent of the budget used for budget monitors.
   * Null before the first evaluation, or when it found no usage.
   */
  value: number | null;
  evaluatedAt: string | null;
  /** Set while the monitor fires. */
  alertId: string;
  triggeredAt: string | null;
};

export type MonitorList = {
  total: number;
  monitors: Monitor[];
};

/** What a monitor compares, in an alert's terms, so the alert formatting applies to it. */
export type Condition = Pick<Alert, 'type' | 'resourceType' | 'metric' | 'comparator' | 'threshold'>;

const comparators: Alert['comparator'][] = ['greaterThan', 'greaterThanEqual', 'lessThan', 'lessThanEqual'];

type Rule = { method?: string; attribute?: string; values?: unknown[] };

export function conditionOf(monitor: Monitor): Condition {
  const condition: Condition = {
    type: monitor.type,
    resourceType: monitor.resourceType,
    metric: '',
    comparator: 'greaterThan',
    threshold: 0,
  };
  for (const text of monitor.rules) {
    let rule: Rule;
    try {
      rule = JSON.parse(text) as Rule;
    } catch {
      continue;
    }
    const comparator = comparators.find((method) => method === rule.method);
    const threshold = rule.values?.[0];
    if (comparator !== undefined && typeof threshold === 'number') {
      return { ...condition, metric: rule.attribute ?? '', comparator, threshold };
    }
  }
  return condition;
}

/** Whether the server knows about acknowledgements, so the app can offer one. */
export function isAcknowledgeable(alert: Alert): boolean {
  return 'acknowledgedAt' in alert;
}

/** Firing and somebody has it. */
export function isAcknowledged(alert: Alert): boolean {
  return alert.status === 'firing' && !!alert.acknowledgedAt;
}

/** Firing with nobody on it yet: what counts and badges. */
export function isUnhandled(alert: Alert): boolean {
  return alert.status === 'firing' && !alert.acknowledgedAt;
}

export function isBudget(subject: Pick<Alert, 'type' | 'resourceType'>): boolean {
  return subject.type === 'budget' || subject.resourceType === 'organization';
}

export function isMonitor(subject: Alert | Monitor): subject is Monitor {
  return 'enabled' in subject;
}

/** The project an alert or monitor belongs to; empty for budget ones. */
export function projectOf(subject: Alert | Monitor): string {
  if (isBudget(subject)) {
    return '';
  }
  if (isMonitor(subject)) {
    return subject.projectId;
  }
  return subject.projectId ?? (subject.resourceType === 'project' ? subject.resourceId : '');
}
