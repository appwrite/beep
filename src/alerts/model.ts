import type { AlertComparator, Models } from '@appwrite.io/console';

import { isProbe } from '@/alerts/probe';

export type Comparator = `${AlertComparator}`;

/**
 * The console SDK's alert, with its metric, comparator and threshold always read: newer servers leave them out and
 * `withCondition` reads them from the `rules` snapshot. A probe monitor's alert compares no metric. Project alerts
 * may also carry the project's name.
 */
export type Alert = Omit<Models.Alert, 'metric' | 'comparator'> & {
  metric: string | null;
  comparator: Comparator | null;
  projectName?: string;
};

export type Monitor = Models.Monitor;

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

/**
 * The alert with its metric, comparator and threshold, read from the `rules` it fired with when the server left them
 * out. A probe's alert compares no metric.
 */
export function withCondition(alert: Models.Alert): Alert {
  if (alert.metric != null && alert.comparator != null) {
    return { ...alert, metric: alert.metric, comparator: alert.comparator };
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
  return subject.projectId || (subject.resourceType === 'project' ? subject.resourceId : '');
}
