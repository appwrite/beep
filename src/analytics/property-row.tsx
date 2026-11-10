import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';

import { host } from '@/analytics/format';
import { leadMetric, type Property, propertyState } from '@/analytics/model';
import { trendQuery } from '@/analytics/queries';
import type { ProjectScope } from '@/appwrite/client';
import { SparklineCard } from '@/charts/sparkline-card';
import { compact } from '@/usage/format';

/**
 * A property with its last 24 hours of what it leads with. One that's off or hasn't heard from anything has no
 * trend to fetch, so it says why instead.
 */
export function PropertyRow({ project, property }: { project: ProjectScope; property: Property }) {
  const state = propertyState(property);
  const metric = leadMetric(property.type);
  const trend = useQuery({ ...trendQuery(project, property.id, metric.id), enabled: state === 'live' });
  const unit = metric.label.toLowerCase();
  const total = state === 'live' && trend.data !== undefined ? compact(trend.data.total) : undefined;
  const detail =
    state === 'disabled'
      ? 'Tracking is off'
      : state === 'waiting'
        ? 'Waiting for the first visitor'
        : `${host(property)} · ${unit} in 24h`;
  return (
    <SparklineCard
      name={property.name}
      detail={detail}
      value={total}
      values={state === 'live' ? trend.data?.points.map((point) => point.value) : undefined}
      loading={state === 'live' && trend.data === undefined && !trend.isError}
      label={`${property.name}, ${state === 'live' ? host(property) : detail}${total === undefined ? '' : `, ${total} ${unit} in 24 hours`}`}
      onPress={() =>
        router.push({
          pathname: '/projects/[id]/analytics/[propertyId]',
          params: { id: project.id, propertyId: property.id },
        })
      }
    />
  );
}
