import { type QueryClient, queryOptions, skipToken } from '@tanstack/react-query';

import { listProperties, loadBreakdown, loadLive, loadOverview, loadTrend } from '@/analytics/api';
import type { BreakdownTab, SeriesMetricId } from '@/analytics/model';
import type { ProjectScope } from '@/appwrite/client';
import type { RangeId } from '@/usage/series';

export const propertiesQuery = (project: ProjectScope | null) =>
  queryOptions({
    queryKey: ['analyticsProperties', project?.id],
    queryFn: project === null ? skipToken : () => listProperties(project),
    staleTime: 5 * 60_000,
  });

export const overviewQuery = (project: ProjectScope | null, propertyId: string, range: RangeId) =>
  queryOptions({
    queryKey: ['analyticsOverview', project?.id, propertyId, range],
    queryFn: project === null ? skipToken : () => loadOverview(project, propertyId, range),
    staleTime: 5 * 60_000,
  });

export const breakdownQuery = (
  project: ProjectScope | null,
  propertyId: string,
  tab: Pick<BreakdownTab, 'dimension' | 'propKey'>,
  range: RangeId,
  limit: number,
) =>
  queryOptions({
    queryKey: ['analyticsBreakdown', project?.id, propertyId, range, tab.dimension, tab.propKey ?? null, limit],
    queryFn: project === null ? skipToken : () => loadBreakdown(project, propertyId, tab, range, limit),
    staleTime: 5 * 60_000,
  });

/** Live visitors are the last five minutes, so they refresh as often as the console's. */
export const liveQuery = (project: ProjectScope | null, propertyId: string) =>
  queryOptions({
    queryKey: ['analyticsLive', project?.id, propertyId],
    queryFn: project === null ? skipToken : () => loadLive(project, propertyId),
    staleTime: 30_000,
    refetchInterval: 30_000,
  });

export const trendQuery = (project: ProjectScope, propertyId: string, metric: SeriesMetricId) =>
  queryOptions({
    queryKey: ['analyticsTrend', project.id, propertyId, metric],
    queryFn: () => loadTrend(project, propertyId, metric),
    staleTime: 5 * 60_000,
  });

const keys = ['analyticsTrend', 'analyticsOverview', 'analyticsBreakdown', 'analyticsLive'];

/**
 * Refetches a project's analytics that are on screen: its properties, and what's shown for each, or for one.
 * Each panel owns its own query, so a pull to refresh reaches them by key rather than one by one.
 */
export function refreshAnalytics(client: QueryClient, projectId: string, propertyId?: string): Promise<unknown> {
  const scope = propertyId === undefined ? [projectId] : [projectId, propertyId];
  return Promise.all([
    client.refetchQueries({ queryKey: ['analyticsProperties', projectId], type: 'active' }),
    ...keys.map((key) => client.refetchQueries({ queryKey: [key, ...scope], type: 'active' })),
  ]);
}
