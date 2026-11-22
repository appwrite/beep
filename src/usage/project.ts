import { AppwriteException } from 'react-native-appwrite';

import { type ProjectScope, call, demo } from '@/appwrite/client';
import type { Unit } from '@/usage/format';
import { climb, wave } from '@/usage/mock';
import {
  change,
  earliest,
  fill,
  headline,
  type Interval,
  type Point,
  type RangeId,
  ranges,
  steps,
  sum,
} from '@/usage/series';

/** The console's project overview tabs. Bandwidth and compute each add up two of the API's metrics. */
export const projectMetrics = [
  {
    id: 'bandwidth',
    label: 'Bandwidth',
    unit: 'bytes',
    sources: ['network.inbound', 'network.outbound'],
    gauge: false,
  },
  { id: 'requests', label: 'Requests', unit: 'count', sources: ['network.requests'], gauge: false },
  { id: 'storage', label: 'Storage', unit: 'bytes', sources: ['storage'], gauge: true },
  { id: 'executions', label: 'Executions', unit: 'count', sources: ['executions'], gauge: false },
  {
    id: 'compute',
    label: 'Compute',
    unit: 'gbHours',
    sources: ['executions.mbSeconds', 'builds.mbSeconds'],
    gauge: false,
  },
] as const satisfies readonly { id: string; label: string; unit: Unit; sources: readonly string[]; gauge: boolean }[];

export type MetricId = (typeof projectMetrics)[number]['id'];

export type MetricUsage = {
  points: Point[];
  value: number;
  change: number | null;
  /**
   * The period before, moved onto this one's times so a chart can draw it behind. Null when the range has no
   * earlier period to compare with.
   */
  previous: { points: Point[]; value: number } | null;
};

export type ProjectUsage = Record<MetricId, MetricUsage>;

type Page = { metrics: { metric: string; points: { time: string; value: number | string }[] }[] };

/** Asks in time order, because the API defaults to newest first and cuts off at `limit`. */
async function read(
  route: 'events' | 'gauges',
  project: ProjectScope,
  metrics: readonly string[],
  from: number,
  to: number,
  interval: Interval | '15m',
): Promise<Record<string, Point[]>> {
  const page = await call<Page>(
    'get',
    `/usage/${route}`,
    {
      metrics,
      interval,
      startAt: new Date(from).toISOString(),
      endAt: new Date(to).toISOString(),
      orderBy: 'time',
      orderDir: 'asc',
      limit: 5000,
    },
    project,
  ).catch((error: unknown) => {
    if (error instanceof AppwriteException && error.type === 'limit_history_exceeded') {
      throw new Error('This organization’s plan doesn’t keep usage history that far back.');
    }
    throw error;
  });
  const series: Record<string, Point[]> = {};
  for (const { metric, points } of page.metrics) {
    series[metric] = points.map((point) => ({ time: new Date(point.time).getTime(), value: Number(point.value) }));
  }
  return series;
}

function sample(project: ProjectScope, source: string, from: number, to: number, step: number): Point[] {
  const seed = [...project.id].reduce((total, letter) => total + letter.charCodeAt(0), source.length);
  const scales: Record<string, number> = {
    'network.inbound': 40_000_000,
    'network.outbound': 220_000_000,
    'network.requests': 18_000,
    storage: 86_000_000_000,
    executions: 2_400,
    'executions.mbSeconds': 1_400_000,
    'builds.mbSeconds': 240_000,
  };
  const scale = (scales[source] ?? 1000) * (step > 3_600_000 ? 24 : 1);
  return source === 'storage'
    ? climb(seed, from, to, step, scales.storage)
    : wave(seed, from, to, step, scale * (1 + (seed % 5) / 4));
}

export async function loadProjectUsage(project: ProjectScope, rangeId: RangeId): Promise<ProjectUsage> {
  const range = ranges[rangeId];
  const step = steps[range.interval];
  const now = Date.now();
  // Counters run through the bucket still filling, so traffic from the last hour (or day) shows up as the console's does.
  const end = (Math.floor(now / step) + 1) * step;
  const start = end - range.span;
  // Thirty whole days reach past what the API keeps, so that range starts at its first whole day.
  const from = Math.max(range.comparable ? start - range.span : start, earliest(now, range.interval));
  const events = projectMetrics.filter((metric) => !metric.gauge).flatMap((metric) => metric.sources);
  const gauges = projectMetrics.filter((metric) => metric.gauge).flatMap((metric) => metric.sources);
  const series: Record<string, Point[]> = demo
    ? Object.fromEntries([...events, ...gauges].map((source) => [source, sample(project, source, from, now, step)]))
    : Object.assign(
        {},
        ...(await Promise.all([
          read('events', project, events, from, now, range.interval),
          read('gauges', project, gauges, from, now, range.interval),
        ])),
      );

  const usage = {} as ProjectUsage;
  for (const metric of projectMetrics) {
    const raw = metric.sources.flatMap((source) => series[source] ?? []);
    // A gauge's reading is a level rather than a running total, so its current one stands.
    const points = fill(raw, from, metric.gauge ? now : end, range.interval, metric.gauge);
    const current = points.filter((point) => point.time >= start);
    // The period before ends a whole span before this one does. A gauge's current period starts and ends on a
    // bucket boundary, so its earlier one includes the bucket this one starts on.
    const last = current.at(-1)?.time;
    const earlier = last === undefined ? [] : points.filter((point) => point.time + range.span <= last);
    const value = headline(current, metric.gauge);
    const before = range.comparable && earlier.length > 0 ? headline(earlier, metric.gauge) : null;
    // A counter's last bucket is still filling, so the change leaves it out of both periods rather than dip.
    const whole = (points: Point[]) => (metric.gauge ? points : points.slice(0, -1));
    usage[metric.id] = {
      points: current,
      value,
      change:
        before === null ? null : change(headline(whole(earlier), metric.gauge), headline(whole(current), metric.gauge)),
      previous:
        before === null
          ? null
          : { points: earlier.map((point) => ({ time: point.time + range.span, value: point.value })), value: before },
    };
  }
  return usage;
}

/** A project's requests over the last 24 hours, one point an hour, and how that compares with the 24 before. */
export type Requests = { points: Point[]; total: number; change: number | null };

/** The last 48 hours in one read, so a project's row can say how its day compares with the one before. */
export async function loadRequests(project: ProjectScope): Promise<Requests> {
  const span = ranges['24h'].span;
  // Through the hour still filling, which the change leaves out of both days.
  const to = (Math.floor(Date.now() / steps['1h']) + 1) * steps['1h'];
  const from = to - 2 * span;
  const source = 'network.requests';
  const raw = demo
    ? sample(project, source, from, to, steps['1h'])
    : ((await read('events', project, [source], from, to, '1h'))[source] ?? []);
  const filled = fill(raw, from, to, '1h', false);
  const points = filled.filter((point) => point.time >= to - span);
  const total = sum(points);
  const before = filled.filter((point) => point.time < to - span);
  return { points, total, change: change(sum(before.slice(0, -1)), sum(points.slice(0, -1))) };
}

export type Resources = { label: string; count: number }[];

const resourceMetrics = [
  { metric: 'databases', label: 'Databases' },
  { metric: 'functions', label: 'Functions' },
  { metric: 'sites', label: 'Sites' },
  { metric: 'buckets', label: 'Buckets' },
  { metric: 'users', label: 'Users' },
  { metric: 'topics', label: 'Topics' },
];

export const resourceLabels = resourceMetrics.map(({ label }) => label);

/** What the project holds: each count's latest gauge reading. */
export async function loadResources(project: ProjectScope): Promise<Resources> {
  if (demo) {
    return resourceMetrics.map(({ label }, index) => ({ label, count: [3, 12, 2, 5, 18_420, 4][index] }));
  }
  const to = Date.now();
  const series = await read(
    'gauges',
    project,
    resourceMetrics.map(({ metric }) => metric),
    to - 2 * 86_400_000,
    to,
    '1d',
  );
  return resourceMetrics.map(({ metric, label }) => ({ label, count: series[metric]?.at(-1)?.value ?? 0 }));
}

/**
 * A metric's hourly readings from `from` to `to`: a counter's events in each hour, a gauge's level. In the demo, a
 * level that climbs to `level` for a gauge, a wave around it for a counter.
 */
export async function loadHourly(
  project: ProjectScope,
  metric: string,
  gauge: boolean,
  from: number,
  to: number,
  level: number,
): Promise<Point[]> {
  const hour = steps['1h'];
  const raw = demo
    ? gauge
      ? climb([...project.id].length, from, to, hour, level)
      : wave([...project.id].length, from, to, hour, level * 2)
    : ((await read(gauge ? 'gauges' : 'events', project, [metric], from, to, '1h'))[metric] ?? []);
  return fill(raw, from, to, '1h', gauge);
}

/** Gauges report a level; everything else counts events. */
const gaugeSources = new Set(['storage', 'files.storage', 'databases.storage', 'realtime.connections', 'users.mau']);

/** Readings around an alert, from six hours before it fired to six hours after it resolved, or now. */
export async function loadAlertHistory(
  project: ProjectScope,
  metric: string,
  startedAt: string,
  resolvedAt: string | null,
): Promise<Point[]> {
  const hours = 6 * 3_600_000;
  const now = Date.now();
  const from = new Date(startedAt).getTime() - hours;
  const to = Math.min(now, resolvedAt === null ? now : new Date(resolvedAt).getTime() + hours);
  const gauge = gaugeSources.has(metric);
  const raw = demo
    ? sample(project, metric, from, to, 3_600_000)
    : ((await read(gauge ? 'gauges' : 'events', project, [metric], from, to, '1h'))[metric] ?? []);
  return fill(raw, from, to, '1h', gauge);
}
