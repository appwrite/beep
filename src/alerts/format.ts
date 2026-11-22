import { type Alert, type Comparator, conditionOf, isBudget, type Monitor } from '@/alerts/model';
import { formatLatency, isProbe, probeLabel, resultLabel } from '@/alerts/probe';
import { bytes, compact, trim } from '@/usage/format';

type Unit = 'bytes' | 'count' | 'percent' | 'gbHours' | 'milliseconds';

type Metric = { label: string; unit: Unit; suffix?: string };

/** The console's monitor metric catalog (`apps/console/src/lib/alerts/metrics.ts`), labels and units only. */
const metrics: Record<string, Metric> = {
  'network.requests': { label: 'Requests', unit: 'count', suffix: 'requests' },
  'network.inbound': { label: 'Inbound bandwidth', unit: 'bytes' },
  'network.outbound': { label: 'Outbound bandwidth', unit: 'bytes' },
  executions: { label: 'Executions', unit: 'count', suffix: 'executions' },
  'executions.mbSeconds': { label: 'Execution GB-hours', unit: 'gbHours' },
  'realtime.connections': { label: 'Concurrent connections', unit: 'count', suffix: 'connections' },
  'users.mau': { label: 'Monthly active users', unit: 'count', suffix: 'users' },
  'auth.method.phone': { label: 'OTP attempts', unit: 'count', suffix: 'attempts' },
  users: { label: 'Sign-ups', unit: 'count', suffix: 'users' },
  'databases.operations.reads': { label: 'Database reads', unit: 'count', suffix: 'reads' },
  'databases.operations.writes': { label: 'Database writes', unit: 'count', suffix: 'writes' },
  'databases.storage': { label: 'Database storage', unit: 'bytes' },
  storage: { label: 'Storage used', unit: 'bytes' },
  'files.storage': { label: 'File storage', unit: 'bytes' },
  'messages.sent': { label: 'Messages sent', unit: 'count', suffix: 'messages' },
  'messages.sms.sent': { label: 'SMS messages sent', unit: 'count', suffix: 'messages' },
  'messages.failed': { label: 'Messages failed', unit: 'count', suffix: 'messages' },
  'webhooks.events.sent': { label: 'Webhook events sent', unit: 'count', suffix: 'events' },
  'webhooks.events.failed': { label: 'Webhook events failed', unit: 'count', suffix: 'events' },
  'avatars.screenshotsGenerated': { label: 'Screenshots generated', unit: 'count', suffix: 'screenshots' },
  'dedicatedDatabases.cpu': { label: 'CPU', unit: 'percent' },
  'dedicatedDatabases.memory': { label: 'Memory', unit: 'percent' },
  'dedicatedDatabases.storage': { label: 'Disk usage', unit: 'bytes' },
  'dedicatedDatabases.connections': { label: 'Connections', unit: 'count', suffix: 'connections' },
  'dedicatedDatabases.qps': { label: 'Queries per second', unit: 'count', suffix: 'QPS' },
  'dedicatedDatabases.iopsRead': { label: 'Read IOPS', unit: 'count', suffix: 'IOPS' },
  'dedicatedDatabases.iopsWrite': { label: 'Write IOPS', unit: 'count', suffix: 'IOPS' },
  'analytics.events': { label: 'Analytics events', unit: 'count', suffix: 'events' },
  'analytics.pageviews': { label: 'Analytics pageviews', unit: 'count', suffix: 'pageviews' },
};

/**
 * Metrics Cloud compares by their latest sample rather than summed over the monitor's window
 * (`app/config/alerts.php`, `kind: gauge`).
 */
const gauges = new Set([
  'realtime.connections',
  'users.mau',
  'databases.storage',
  'storage',
  'files.storage',
  'dedicatedDatabases.cpu',
  'dedicatedDatabases.memory',
  'dedicatedDatabases.storage',
  'dedicatedDatabases.connections',
]);

/** Whether Cloud compares the metric's latest sample rather than its sum over the monitor's window. */
export function isGauge(metric: string): boolean {
  return gauges.has(metric);
}

const budget: Metric = { label: 'Budget used', unit: 'percent' };

/** What an alert or a monitor measures. */
type Measured = Pick<Alert, 'type' | 'resourceType' | 'metric'>;

/** A probe's reading is its check's latency, so its alerts format as one. */
function metricOf(subject: Measured): Metric {
  if (isBudget(subject)) {
    return budget;
  }
  if (isProbe(subject)) {
    return { label: `${probeLabel(subject.type)} check`, unit: 'milliseconds' };
  }
  return metrics[subject.metric ?? ''] ?? { label: subject.metric ?? '', unit: 'count' };
}

export function metricLabel(subject: Measured): string {
  return metricOf(subject).label;
}

/** The unit a threshold is typed in, `GB` for 65 GB or `K` for 412K executions: readings divided by `factor`. */
export type Scale = { factor: number; unit: string };

export function scaleOf(subject: Measured, value: number): Scale {
  const metric = metricOf(subject);
  switch (metric.unit) {
    case 'bytes': {
      const units = ['B', 'KB', 'MB', 'GB', 'TB', 'PB'];
      let index = 0;
      while (index < units.length - 1 && Math.abs(value) >= 1000 ** (index + 1)) {
        index++;
      }
      return { factor: 1000 ** index, unit: units[index] };
    }
    case 'gbHours':
      return { factor: 3_600_000, unit: 'GB-hours' };
    case 'percent':
      return { factor: 1, unit: '%' };
    case 'milliseconds':
      return { factor: 1, unit: 'ms' };
    default: {
      const [factor, prefix] = Math.abs(value) >= 1e7 ? [1e6, 'M'] : Math.abs(value) >= 1e4 ? [1e3, 'K'] : [1, ''];
      // The noun is left to the text around the number, which already says what's counted.
      return { factor, unit: prefix };
    }
  }
}

const comparators: Record<Comparator, string> = {
  greaterThan: '>',
  greaterThanEqual: '≥',
  lessThan: '<',
  lessThanEqual: '≤',
};

export function comparatorSymbol(alert: Pick<Alert, 'comparator'>): string {
  return (alert.comparator !== null && comparators[alert.comparator]) || '>';
}

/** A reading without its noun, for tight spots such as a chart's axis: `412.6K`, `6.2 GB`. */
export function formatShort(subject: Measured, value: number): string {
  return metricOf(subject).unit === 'count' ? compact(value) : formatValue(subject, value);
}

/** A reading in its metric's unit: `6.2 GB`, `12.4K executions`, `102%`. */
export function formatValue(subject: Measured, value: number): string {
  const metric = metricOf(subject);
  switch (metric.unit) {
    case 'bytes':
      return bytes(value);
    case 'percent':
      return `${trim(value)}%`;
    case 'gbHours':
      return `${trim(value / 3_600_000)} GB-hours`;
    case 'milliseconds':
      return formatLatency(value);
    default:
      return metric.suffix === undefined ? compact(value) : `${compact(value)} ${metric.suffix}`;
  }
}

/**
 * `6.2 GB > 5 GB` while firing; a resolved alert shows the peak that crossed the threshold. A probe's alert has no
 * threshold, so it reads as what the failing check found: `Connection refused`.
 */
export function formatComparison(alert: Alert): string {
  if (isProbe(alert)) {
    return resultLabel(alert.result);
  }
  const threshold = `${comparatorSymbol(alert)} ${formatValue(alert, alert.threshold)}`;
  if (alert.status === 'resolved') {
    return `peak ${formatValue(alert, alert.peak)} ${threshold}`;
  }
  return `${formatValue(alert, alert.value)} ${threshold}`;
}

const triggers: Record<Comparator, string> = {
  greaterThan: 'fires above',
  greaterThanEqual: 'fires at',
  lessThan: 'fires below',
  lessThanEqual: 'fires at or below',
};

/** Who a monitor emails, from its organization roles: `Owners, Developers`. */
export function formatRoles(roles: string[]): string {
  if (roles.length === 0) {
    return 'No one';
  }
  return roles
    .map((role) => role.charAt(0).toUpperCase() + role.slice(1) + (role === 'billing' || role.endsWith('s') ? '' : 's'))
    .join(', ');
}

/** When a monitor fires: `fires above 150 GB`, `fires at 75%`. */
export function formatTrigger(monitor: Monitor): string {
  const condition = conditionOf(monitor);
  return `${triggers[condition.comparator]} ${formatValue(condition, condition.threshold)}`;
}

/** `24 hours`, `7 days`, `30 minutes` */
export function formatWindow(seconds: number): string {
  const plural = (count: number, unit: string) => `${count} ${unit}${count === 1 ? '' : 's'}`;
  if (seconds >= 172_800 && seconds % 86_400 === 0) {
    return plural(seconds / 86_400, 'day');
  }
  if (seconds >= 3600 && seconds % 3600 === 0) {
    return plural(seconds / 3600, 'hour');
  }
  return plural(Math.round(seconds / 60), 'minute');
}

/** What a monitor watches: `Outbound bandwidth over 24 hours`; gauges compare their latest sample, so no window. */
export function formatWatched(monitor: Monitor): string {
  const condition = conditionOf(monitor);
  const label = metricLabel(condition);
  if (isBudget(condition) || gauges.has(condition.metric) || monitor.window <= 0) {
    return label;
  }
  return `${label} over ${formatWindow(monitor.window)}`;
}

/** `37% used · fires at 75%`, `6.2 GB · fires above 8 GB`; just the threshold before a reading. */
export function formatReading(monitor: Monitor): string {
  const condition = conditionOf(monitor);
  const threshold = `${triggers[condition.comparator]} ${formatValue(condition, condition.threshold)}`;
  if (monitor.value === null) {
    return threshold;
  }
  const value = formatValue(condition, monitor.value);
  return `${isBudget(condition) ? `${value} used` : value} · ${threshold}`;
}

/** How far past the threshold the reading went, from 0 to 1 and beyond, for the gauge. */
export function ratio(alert: Alert, value: number): number {
  if (alert.threshold === 0) {
    return value > 0 ? 1 : 0;
  }
  return value / alert.threshold;
}

/**
 * Whether a firing alert has outlasted the window its monitor sums over. Everything the monitor counts by then
 * happened after the alert began, so the reading is the project's usual level rather than a spike that will
 * pass. Gauges and budgets sum over no window.
 */
export function outlasts(alert: Alert, monitor: Monitor, now: Date = new Date()): boolean {
  if (
    alert.status !== 'firing' ||
    isBudget(alert) ||
    isProbe(alert) ||
    gauges.has(alert.metric ?? '') ||
    monitor.window <= 0
  ) {
    return false;
  }
  return now.getTime() - new Date(alert.$createdAt).getTime() > monitor.window * 1000;
}

/** `9.9×`, `12×`: the reading in thresholds, for an alert that fires above one. Null when it's under twice over. */
export function formatMultiple(alert: Alert): string | null {
  const times = ratio(alert, alert.value);
  if (alert.comparator === null || alert.comparator.startsWith('less') || alert.threshold === 0 || times < 2) {
    return null;
  }
  return `${times < 10 ? trim(times) : Math.round(times)}×`;
}

const time = new Intl.DateTimeFormat('en', { hour: 'numeric', minute: '2-digit' });
const day = new Intl.DateTimeFormat('en', { weekday: 'long', month: 'short', day: 'numeric' });
const dateTime = new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

export function formatTime(iso: string): string {
  return time.format(new Date(iso));
}

export function formatDateTime(iso: string): string {
  return dateTime.format(new Date(iso));
}

/** `Today`, `Yesterday`, or `Monday, Nov 2` */
export function formatDay(iso: string, now: Date = new Date()): string {
  const date = new Date(iso);
  const start = (value: Date) => new Date(value.getFullYear(), value.getMonth(), value.getDate()).getTime();
  const days = Math.round((start(now) - start(date)) / 86_400_000);
  if (days === 0) {
    return 'Today';
  }
  if (days === 1) {
    return 'Yesterday';
  }
  return day.format(date);
}

/** `12 min`, `3 h 5 min`, `2 d`, `1 d 7 h` */
export function formatDuration(from: string, to: string): string {
  const minutes = Math.max(0, Math.round((new Date(to).getTime() - new Date(from).getTime()) / 60_000));
  if (minutes < 60) {
    return `${minutes} min`;
  }
  const hours = Math.floor(minutes / 60);
  if (hours < 24) {
    const rest = minutes % 60;
    return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`;
  }
  const rest = hours % 24;
  return rest === 0 ? `${hours / 24} d` : `${Math.floor(hours / 24)} d ${rest} h`;
}

/** `4 min ago` */
export function formatAgo(iso: string, now: Date = new Date()): string {
  const minutes = Math.round((now.getTime() - new Date(iso).getTime()) / 60_000);
  if (minutes < 1) {
    return 'just now';
  }
  return `${formatDuration(iso, now.toISOString())} ago`;
}

/** Who has the alert: a member by name, or an API key, which has none. */
export function formatAcknowledger(alert: Pick<Alert, 'acknowledgedBy' | 'acknowledgedByName'>): string {
  if (alert.acknowledgedByName) {
    return alert.acknowledgedByName;
  }
  return alert.acknowledgedBy ? 'A member' : 'An API key';
}

/** `Acknowledged by Ada`, `Acknowledged by a member`, `Acknowledged with an API key` */
export function formatAcknowledged(alert: Pick<Alert, 'acknowledgedBy' | 'acknowledgedByName'>): string {
  if (alert.acknowledgedByName) {
    return `Acknowledged by ${alert.acknowledgedByName}`;
  }
  return alert.acknowledgedBy ? 'Acknowledged by a member' : 'Acknowledged with an API key';
}
