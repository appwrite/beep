import { formatDay } from '@/alerts/format';
import {
  type Alert,
  conditionOf,
  isAcknowledged,
  isBudget,
  isUnhandled,
  type Monitor,
  projectOf,
} from '@/alerts/model';
import { type Severity, severityOf } from '@/alerts/severity';

export type Filter = {
  firing: boolean;
  /** One level, or null for every level. */
  severity: Severity | null;
  /** `all`, `budget`, or a project ID. */
  scope: string;
};

export const everything: Filter = { firing: false, severity: null, scope: 'all' };

export function matches(subject: Alert | Monitor, filter: Filter): boolean {
  if (filter.firing && subject.status !== 'firing') {
    return false;
  }
  if (filter.severity !== null && severityOf(subject) !== filter.severity) {
    return false;
  }
  if (filter.scope === 'budget') {
    return isBudget(subject);
  }
  return filter.scope === 'all' || projectOf(subject) === filter.scope;
}

export type Project = { id: string; name: string };

/** Projects that have alerts or monitors, by name. Monitors carry no name, so `names` supplies one. */
export function projects(subjects: (Alert | Monitor)[], names = new Map<string, string>()): Project[] {
  const found = new Map<string, string>();
  for (const subject of subjects) {
    const id = projectOf(subject);
    if (id !== '' && !found.has(id)) {
      found.set(id, ('projectName' in subject && subject.projectName) || names.get(id) || id);
    }
  }
  return [...found].map(([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name));
}

/** An organization's budget monitors: one reading, a threshold each. */
export type Budget = { $id: string; monitors: Monitor[] };

export function isBudgetGroup(subject: Alert | Monitor | Budget): subject is Budget {
  return 'monitors' in subject;
}

/**
 * The monitors, with two or more budget monitors folded into one entry where the first of them stood, lowest
 * threshold first. They read the same percentage, so one card says it once.
 */
export function watched(monitors: Monitor[]): (Monitor | Budget)[] {
  const budget = monitors.filter(isBudget).sort((a, b) => conditionOf(a).threshold - conditionOf(b).threshold);
  if (budget.length < 2) {
    return monitors;
  }
  const at = monitors.findIndex(isBudget);
  const rest = monitors.filter((monitor) => !isBudget(monitor));
  return [...rest.slice(0, at), { $id: 'budget', monitors: budget }, ...rest.slice(at)];
}

export type Section = { title: string; data: Alert[] };

/**
 * Firing alerts nobody has acknowledged first, then acknowledged ones that still fire, newest first; then resolved
 * alerts grouped by the day they resolved.
 */
export function sections(alerts: Alert[]): Section[] {
  const firing = alerts.filter(isUnhandled);
  const acknowledged = alerts.filter(isAcknowledged);
  const resolved = alerts
    .filter((alert) => alert.status === 'resolved')
    .sort((a, b) => resolvedAt(b).localeCompare(resolvedAt(a)));

  const result: Section[] = [];
  if (firing.length > 0) {
    result.push({ title: 'Firing', data: firing });
  }
  if (acknowledged.length > 0) {
    result.push({ title: 'Acknowledged', data: acknowledged });
  }
  for (const alert of resolved) {
    const title = formatDay(resolvedAt(alert));
    const last = result[result.length - 1];
    if (last !== undefined && last.title === title) {
      last.data.push(alert);
    } else {
      result.push({ title, data: [alert] });
    }
  }
  return result;
}

function resolvedAt(alert: Alert): string {
  return alert.resolvedAt || alert.$updatedAt;
}
