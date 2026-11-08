import { type Alert, conditionOf, isBudget, type Monitor } from '@/alerts/model';
import { bytes, compact, trim } from '@/usage/format';

type Unit = 'bytes' | 'count' | 'percent' | 'gbHours';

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

const budget: Metric = { label: 'Budget used', unit: 'percent' };

/** What an alert or a monitor measures. */
type Measured = Pick<Alert, 'type' | 'resourceType' | 'metric'>;

function metricOf(subject: Measured): Metric {
  if (isBudget(subject)) {
    return budget;
  }
  return metrics[subject.metric] ?? { label: subject.metric, unit: 'count' };
}

export function metricLabel(subject: Measured): string {
  return metricOf(subject).label;
}

const comparators: Record<Alert['comparator'], string> = {
  greaterThan: '>',
  greaterThanEqual: '≥',
  lessThan: '<',
  lessThanEqual: '≤',
};

export function comparatorSymbol(alert: Pick<Alert, 'comparator'>): string {
  return comparators[alert.comparator] ?? '>';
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
    default:
      return metric.suffix === undefined ? compact(value) : `${compact(value)} ${metric.suffix}`;
  }
}

/** `6.2 GB > 5 GB` while firing; a resolved alert shows the peak that crossed the threshold. */
export function formatComparison(alert: Alert): string {
  const threshold = `${comparatorSymbol(alert)} ${formatValue(alert, alert.threshold)}`;
  if (alert.status === 'resolved') {
    return `peak ${formatValue(alert, alert.peak)} ${threshold}`;
  }
  return `${formatValue(alert, alert.value)} ${threshold}`;
}

const triggers: Record<Alert['comparator'], string> = {
  greaterThan: 'fires above',
  greaterThanEqual: 'fires at',
  lessThan: 'fires below',
  lessThanEqual: 'fires at or below',
};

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

/** `37% of budget used · fires at 75%`, `6.2 GB · fires above 8 GB`; just the threshold before a reading. */
export function formatReading(monitor: Monitor): string {
  const condition = conditionOf(monitor);
  const threshold = `${triggers[condition.comparator]} ${formatValue(condition, condition.threshold)}`;
  if (monitor.value === null) {
    return threshold;
  }
  const value = formatValue(condition, monitor.value);
  return `${isBudget(condition) ? `${value} of budget used` : value} · ${threshold}`;
}

/** How far past the threshold the reading went, from 0 to 1 and beyond, for the gauge. */
export function ratio(alert: Alert, value: number): number {
  if (alert.threshold === 0) {
    return value > 0 ? 1 : 0;
  }
  return value / alert.threshold;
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

/** `12 min`, `3 h 5 min`, `2 d` */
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
  return `${Math.floor(hours / 24)} d`;
}

/** `4 min ago` */
export function formatAgo(iso: string, now: Date = new Date()): string {
  const minutes = Math.round((now.getTime() - new Date(iso).getTime()) / 60_000);
  if (minutes < 1) {
    return 'just now';
  }
  return `${formatDuration(iso, now.toISOString())} ago`;
}
