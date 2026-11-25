import { isProbe, type ProbeResult } from '@/alerts/probe';
import type { Severity } from '@/alerts/severity';

export type Comparator = 'greaterThan' | 'greaterThanEqual' | 'lessThan' | 'lessThanEqual';

/**
 * The console's `Alert` model, as `GET /v1/organizations/:organizationId/alerts` returns it. Budget alerts
 * come from organization monitors (`type: 'budget'`, `resourceType: 'organization'`) and measure the
 * share of the budget used, in percent. Probe monitors (`type` `http`, `dns`, `tcp` or `smtp`) compare no metric:
 * their alerts have no `metric` or `comparator`, a `threshold` of 0, their check's latency in milliseconds as the
 * reading, and what the failing check found as `result`.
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
  /** Deprecated by `severity`: whether that severity is `critical`. Absent on newer servers. */
  critical?: boolean;
  /** Null for a probe monitor's alert. Newer servers may leave these three out; `withCondition` reads them from `rules`. */
  metric: string | null;
  /** Null for a probe monitor's alert. */
  comparator: Comparator | null;
  threshold: number;
  /** Latest reading while the alert fired: the metric's value, or a probe's latency in milliseconds. */
  value: number;
  /** Probe monitors: the latency of the latest check on the alert, in milliseconds. Absent on older servers. */
  latency?: number | null;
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
  /** What a probe monitor's failing check found when the alert opened. Null or absent for usage and budget alerts. */
  result?: ProbeResult | null;
  /**
   * The escalation notifying the team step by step; empty when the monitor notified its `notify` roles. These four
   * are absent on servers without escalations; read them with `escalationOf`.
   */
  escalationId?: string;
  /** Index of the next step to notify, from 0; the number of steps once the last round has gone out. */
  escalationStep?: number;
  /** How many times the steps have been repeated for this alert. */
  escalationRound?: number;
  /** When the next step is due. Null when nothing is due: acknowledged, resolved, or every step has gone out. */
  escalatesAt?: string | null;
};

export type AlertList = {
  total: number;
  alerts: AlertReply[];
};

/**
 * The console's `Monitor` model, as `GET /v1/organizations/:organizationId/monitors` returns it. Cloud creates
 * the `budget` monitors from the organization's budget settings; `usage` monitors watch a project, and probe
 * monitors (`http`, `dns`, `tcp`, `smtp`) check a target of the project's on their own interval. The probe fields are
 * absent on servers from before probes.
 */
export type Monitor = {
  $id: string;
  $createdAt: string;
  $updatedAt: string;
  name: string;
  /** Empty for budget monitors. */
  projectId: string;
  /**
   * Query strings that must all hold to fire: one compares the metric with the threshold, others scope it. Probe
   * monitors on newer servers describe their check here too, in place of `statusCodes`, `certificateDays` and `answer`.
   */
  rules: string[];
  type: string;
  resourceType: string;
  resourceId: string;
  /** Seconds a counter metric is summed over; gauges compare their latest value. */
  window: number;
  cooldown: number;
  /** Whether the monitor is evaluated. */
  enabled: boolean;
  /** Roles notified once when it fires. Kept, but not used, while `escalationId` is set. */
  notify: string[];
  /** The organization's escalation that notifies the team instead of `notify`. Empty or absent for none. */
  escalationId?: string;
  /** How urgent its alerts are. Absent on servers from before severities; read it with `severityOf`. */
  severity?: Severity;
  /** Deprecated by `severity`: whether that severity is `critical`. Absent on newer servers. */
  critical?: boolean;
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
  /** Probe monitors: seconds between two checks, and how long one may take. */
  interval?: number;
  timeout?: number;
  /** HTTP monitors: what is requested and which status codes pass (empty for any 2xx). The last two on older servers. */
  url?: string;
  method?: string | null;
  statusCodes?: number[];
  /** HTTP monitors: days before the certificate expires from which the check fails; 0 never warns. */
  certificateDays?: number;
  /** DNS monitors: the record queried, the resolver (empty for the server's) and the answer expected (empty for any). */
  domain?: string;
  record?: string | null;
  resolver?: string;
  answer?: string;
  /** TCP and SMTP monitors. */
  host?: string;
  port?: number;
  /** SMTP monitors: `none`, `starttls` or `implicit`; empty (older servers) or `auto` follows the port. */
  tlsMode?: string | null;
  /** Probe monitors: what the last check found, null before the first. */
  result?: ProbeResult | null;
  /** Probe monitors: milliseconds the last check took. */
  latency?: number | null;
  /** Probe monitors: the HTTP status, SMTP reply or DNS response code of the last check. */
  code?: number | null;
  /** Probe monitors: when the certificate the last check saw expires; null without TLS. */
  certificateExpiresAt?: string | null;
};

export type MonitorList = {
  total: number;
  monitors: Monitor[];
};

/** What a monitor compares, in an alert's terms, so the alert formatting applies to it. */
export type Condition = Pick<Alert, 'type' | 'resourceType'> & {
  metric: string;
  comparator: Comparator;
  threshold: number;
};

const comparators: Comparator[] = ['greaterThan', 'greaterThanEqual', 'lessThan', 'lessThanEqual'];

type Rule = { method?: string; attribute?: string; values?: unknown[] };

export function conditionOf(monitor: Pick<Monitor, 'type' | 'resourceType' | 'rules'>): Condition {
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

/** An alert as the server sends it: newer servers leave out what its `rules` snapshot already says. */
export type AlertReply = Omit<Alert, 'metric' | 'comparator' | 'threshold'> &
  Partial<Pick<Alert, 'metric' | 'comparator' | 'threshold'>>;

/**
 * The alert with its metric, comparator and threshold, read from the `rules` it fired with when the server left them
 * out. A probe's alert compares no metric, as older servers say with nulls and a threshold of 0.
 */
export function withCondition(alert: AlertReply): Alert {
  if (alert.metric !== undefined && alert.comparator !== undefined && alert.threshold !== undefined) {
    return alert as Alert;
  }
  if (isProbe(alert)) {
    return { ...alert, metric: null, comparator: null, threshold: 0 };
  }
  const condition = conditionOf(alert);
  const found = condition.metric !== '';
  return {
    ...alert,
    metric: found ? condition.metric : null,
    comparator: found ? condition.comparator : null,
    threshold: condition.threshold,
  };
}

/**
 * The monitor an alert or a link names. IDs are unique only within a project on newer servers, so the project picks
 * between monitors of the same ID when it's known; budget monitors, and links without one, match on the ID alone.
 */
export function findMonitor(monitors: Monitor[] | undefined, monitorId: string, projectId = ''): Monitor | undefined {
  return monitors?.find((entry) => entry.$id === monitorId && (projectId === '' || projectOf(entry) === projectId));
}

/** Whether two monitors are the same one: the same ID in the same project. */
export function isSameMonitor(a: Monitor, b: Monitor): boolean {
  return a.$id === b.$id && projectOf(a) === projectOf(b);
}

/** The monitor's rules with the comparison's threshold set to `threshold`, and the rules that scope it as they were. */
export function withThreshold(monitor: Monitor, threshold: number): string[] {
  return monitor.rules.map((text) => {
    let rule: Rule;
    try {
      rule = JSON.parse(text) as Rule;
    } catch {
      return text;
    }
    const compares = comparators.some((method) => method === rule.method) && typeof rule.values?.[0] === 'number';
    return compares ? JSON.stringify({ ...rule, values: [threshold] }) : text;
  });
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
