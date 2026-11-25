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
import { isProbe } from '@/alerts/probe';
import { type Severity, severityOf } from '@/alerts/severity';

/** What a monitor watches: a usage metric, the organization's budget, or an uptime check on a target. */
export type Kind = 'usage' | 'budget' | 'check';

/** A monitor is active, or paused in the console or the app. */
export type State = 'active' | 'paused';

/** Each group lists the values to keep; an empty group keeps everything. */
export type Filter = {
  severity: Severity[];
  kind: Kind[];
  /** Project IDs. */
  project: string[];
  /** Monitors only: alerts are never paused. */
  state: State[];
};

export const everything: Filter = { severity: [], kind: [], project: [], state: [] };

export const kindLabels: Record<Kind, string> = { usage: 'Usage', budget: 'Budget', check: 'Uptime check' };

export function kindOf(subject: Pick<Alert | Monitor, 'type' | 'resourceType'>): Kind {
  return isBudget(subject) ? 'budget' : isProbe(subject) ? 'check' : 'usage';
}

export function matches(subject: Alert | Monitor, filter: Filter): boolean {
  const kept = <T extends string>(values: T[], value: T) => values.length === 0 || values.includes(value);
  return (
    kept(filter.severity, severityOf(subject)) &&
    kept(filter.kind, kindOf(subject)) &&
    // A budget belongs to the organization, not a project, so picking projects leaves budgets out.
    (filter.project.length === 0 || filter.project.includes(projectOf(subject))) &&
    ('enabled' in subject ? kept(filter.state, subject.enabled ? 'active' : 'paused') : true)
  );
}

/** Whether the search term appears in the name or the project's name, ignoring case. */
export function found(subject: Alert | Monitor, term: string, project = ''): boolean {
  const needle = term.trim().toLowerCase();
  if (needle === '') {
    return true;
  }
  const projectName = ('projectName' in subject && subject.projectName) || project;
  return [subject.name, projectName, projectOf(subject)].some((entry) => entry.toLowerCase().includes(needle));
}

/** How far back the history goes. */
export type Range = '24h' | '7d' | '30d' | 'all';

export const ranges: { value: Range; label: string }[] = [
  { value: '24h', label: '24h' },
  { value: '7d', label: '7 days' },
  { value: '30d', label: '30 days' },
  { value: 'all', label: 'All' },
];

const rangeHours: Record<Exclude<Range, 'all'>, number> = { '24h': 24, '7d': 24 * 7, '30d': 24 * 30 };

/** Whether a resolved alert resolved within the range. */
export function within(alert: Alert, range: Range, now: Date = new Date()): boolean {
  if (range === 'all') {
    return true;
  }
  return now.getTime() - new Date(resolvedAt(alert)).getTime() <= rangeHours[range] * 3_600_000;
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

export function resolvedAt(alert: Alert): string {
  return alert.resolvedAt || alert.$updatedAt;
}
