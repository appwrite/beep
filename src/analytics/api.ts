import { Query } from 'react-native-appwrite';

import { sampleMetrics, sampleProperties } from '@/analytics/mock';
import {
  type AggregateMetricId,
  type Dimension,
  engagementMetrics,
  type Property,
  type PropertyType,
  type SeriesMetricId,
  seriesMetric,
  seriesMetrics,
} from '@/analytics/model';
import { type ProjectScope, call, demo } from '@/appwrite/client';
import { change, earliest, fill, type Interval, type Point, type RangeId, ranges, steps } from '@/usage/series';

/** What the metrics route takes. Leaving out both `interval` and `dimensions` asks for one row over the window. */
export type MetricsRequest = {
  startAt: string;
  endAt: string;
  interval?: Interval;
  dimensions?: [Dimension];
  propKey?: string;
  limit?: number;
};

/**
 * One row of `GET /analytics/properties/:propertyId/metrics`. Only the aggregate row carries `visits` and the
 * averages, and breakdown rows have no `pageviews`.
 */
export type MetricRow = {
  value: string | null;
  date: string | null;
  visitors: number;
  sessions: number;
  events: number;
  pageviews: number | null;
  users: number | null;
  visits: number | null;
  bounceRate: number | null;
  visitDuration: number | null;
  viewsPerVisit: number | null;
  scrollDepth: number | null;
  engagementTime: number | null;
};

export type Figure = { value: number; change: number | null };

/** A range's headline figures and its charts. Unique visitors don't add up across buckets, so totals never sum the series. */
export type Overview = {
  totals: Record<AggregateMetricId, Figure>;
  series: Record<SeriesMetricId, Point[]>;
};

export type BreakdownRow = { value: string; visitors: number; events: number };

type PropertyReply = {
  properties: {
    $id: string;
    name: string;
    domain: string;
    type: PropertyType;
    enabled: boolean;
    identifyUsers: boolean;
    firstAccessedAt: string;
  }[];
};

const page = 100;

/** Every property in the project, a page at a time, though a project rarely has more than a handful. */
export async function listProperties(project: ProjectScope): Promise<Property[]> {
  if (demo) {
    return sampleProperties(project.id);
  }
  const properties: Property[] = [];
  let cursor: string | null = null;
  do {
    const reply: PropertyReply = await call<PropertyReply>(
      'get',
      '/analytics/properties',
      { queries: [Query.limit(page), ...(cursor === null ? [] : [Query.cursorAfter(cursor)])] },
      project,
    );
    properties.push(
      ...reply.properties.map((property) => ({
        id: property.$id,
        name: property.name,
        domain: property.domain,
        type: property.type,
        enabled: property.enabled,
        identifyUsers: property.identifyUsers,
        firstAccessedAt: property.firstAccessedAt === '' ? null : property.firstAccessedAt,
      })),
    );
    cursor = reply.properties.length === page ? reply.properties[page - 1].$id : null;
  } while (cursor !== null);
  return properties;
}

async function read(project: ProjectScope, propertyId: string, request: MetricsRequest): Promise<MetricRow[]> {
  if (demo) {
    return sampleMetrics(project, propertyId, request);
  }
  const reply = await call<{ metrics: MetricRow[] }>(
    'get',
    `/analytics/properties/${propertyId}/metrics`,
    request,
    project,
  );
  return reply.metrics;
}

/** The route counts both ends, so the window stops a second short and back-to-back windows don't share a second. */
function between(from: number, to: number): Pick<MetricsRequest, 'startAt' | 'endAt'> {
  return { startAt: new Date(from).toISOString(), endAt: new Date(to - 1000).toISOString() };
}

/**
 * A range's window: up to the last whole bucket, as the one still filling would dip at the end and drag the
 * change. Thirty whole days reach past what Free keeps, so that range starts at its first whole day.
 */
function bounds(rangeId: RangeId): { start: number; end: number } {
  const range = ranges[rangeId];
  const now = Date.now();
  const step = steps[range.interval];
  const end = Math.floor(now / step) * step;
  return { start: Math.max(end - range.span, earliest(now, range.interval)), end };
}

const empty: MetricRow = {
  value: null,
  date: null,
  visitors: 0,
  sessions: 0,
  events: 0,
  pageviews: null,
  users: null,
  visits: null,
  bounceRate: null,
  visitDuration: null,
  viewsPerVisit: null,
  scrollDepth: null,
  engagementTime: null,
};

async function aggregate(project: ProjectScope, propertyId: string, from: number, to: number): Promise<MetricRow> {
  const [row] = await read(project, propertyId, between(from, to));
  return row ?? empty;
}

function readings(row: MetricRow): Record<AggregateMetricId, number> {
  const values = {} as Record<AggregateMetricId, number>;
  for (const metric of seriesMetrics) {
    values[metric.id] = row[metric.aggregate] ?? 0;
  }
  for (const metric of engagementMetrics) {
    values[metric.id] = row[metric.id] ?? 0;
  }
  return values;
}

/** The API leaves out empty buckets, so the series is filled with zeros over the whole window. */
function series(
  rows: MetricRow[],
  field: (typeof seriesMetrics)[number]['series'],
  from: number,
  to: number,
  interval: Interval,
): Point[] {
  const points = rows.flatMap((row) =>
    row.date === null ? [] : [{ time: new Date(row.date).getTime(), value: row[field] ?? 0 }],
  );
  return fill(points, from, to, interval, false);
}

export async function loadOverview(project: ProjectScope, propertyId: string, rangeId: RangeId): Promise<Overview> {
  const range = ranges[rangeId];
  const { start, end } = bounds(rangeId);
  // Thirty days is as far back as Free keeps, and the API quietly trims the window, so that range has no comparison.
  const [current, previous, rows] = await Promise.all([
    aggregate(project, propertyId, start, end),
    range.comparable ? aggregate(project, propertyId, start - range.span, start) : null,
    read(project, propertyId, { ...between(start, end), interval: range.interval }),
  ]);
  const latest = readings(current);
  const earlier = previous === null ? null : readings(previous);
  const totals = {} as Record<AggregateMetricId, Figure>;
  for (const id of Object.keys(latest) as AggregateMetricId[]) {
    totals[id] = { value: latest[id], change: earlier === null ? null : change(earlier[id], latest[id]) };
  }
  const charts = {} as Record<SeriesMetricId, Point[]>;
  for (const metric of seriesMetrics) {
    charts[metric.id] = series(rows, metric.series, start, end, range.interval);
  }
  return { totals, series: charts };
}

/** The top values of one dimension over a range, ranked by the API: by events for event names, visitors otherwise. */
export async function loadBreakdown(
  project: ProjectScope,
  propertyId: string,
  tab: { dimension: Dimension; propKey?: string },
  rangeId: RangeId,
  limit: number,
): Promise<BreakdownRow[]> {
  const { start, end } = bounds(rangeId);
  const rows = await read(project, propertyId, {
    ...between(start, end),
    dimensions: [tab.dimension],
    ...(tab.propKey === undefined ? {} : { propKey: tab.propKey }),
    limit,
  });
  return rows.map((row) => ({ value: row.value ?? '', visitors: row.visitors, events: row.events }));
}

/** Visitors in the last five minutes, as the console counts live visitors. */
export async function loadLive(project: ProjectScope, propertyId: string): Promise<number> {
  const now = Date.now();
  const row = await aggregate(project, propertyId, now - 5 * 60_000, now);
  return row.visitors;
}

/** The last 24 whole hours of one metric for a property's row: the total from the aggregate, one point an hour. */
export async function loadTrend(
  project: ProjectScope,
  propertyId: string,
  metricId: SeriesMetricId,
): Promise<{ total: number; points: Point[] }> {
  const metric = seriesMetric(metricId);
  const to = Math.floor(Date.now() / steps['1h']) * steps['1h'];
  const from = to - ranges['24h'].span;
  const [row, rows] = await Promise.all([
    aggregate(project, propertyId, from, to),
    read(project, propertyId, { ...between(from, to), interval: '1h' }),
  ]);
  return { total: row[metric.aggregate] ?? 0, points: series(rows, metric.series, from, to, '1h') };
}
