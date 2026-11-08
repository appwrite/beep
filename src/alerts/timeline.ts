import { formatDay } from '@/alerts/format';
import { type Alert, isBudget, type Monitor, projectOf } from '@/alerts/model';

export type Filter = {
  firing: boolean;
  critical: boolean;
  /** `all`, `budget`, or a project ID. */
  scope: string;
};

export const everything: Filter = { firing: false, critical: false, scope: 'all' };

export function matches(subject: Alert | Monitor, filter: Filter): boolean {
  if (filter.firing && subject.status !== 'firing') {
    return false;
  }
  if (filter.critical && !subject.critical) {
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

export type Section = { title: string; data: Alert[] };

/** Firing alerts first, newest first; then resolved alerts grouped by the day they resolved. */
export function sections(alerts: Alert[]): Section[] {
  const firing = alerts.filter((alert) => alert.status === 'firing');
  const resolved = alerts
    .filter((alert) => alert.status === 'resolved')
    .sort((a, b) => resolvedAt(b).localeCompare(resolvedAt(a)));

  const result: Section[] = [];
  if (firing.length > 0) {
    result.push({ title: 'Firing', data: firing });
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
