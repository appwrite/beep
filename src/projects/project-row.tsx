import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import type { ComponentProps } from 'react';

import { SparklineCard } from '@/charts/sparkline-card';
import { type Project, regionName } from '@/projects/api';
import { compact } from '@/usage/format';
import { requestsQuery } from '@/usage/queries';
import { sum } from '@/usage/series';

type CardProps = Omit<ComponentProps<typeof SparklineCard>, 'onPress'> & { id?: string };

/** A project's card, which opens the project once its ID is known. */
export function ProjectCard({ id, ...props }: CardProps) {
  return (
    <SparklineCard
      {...props}
      onPress={id === undefined ? undefined : () => router.push({ pathname: '/projects/[id]', params: { id } })}
    />
  );
}

/** A row loads its own requests when it scrolls into view, as the API has no per-organization equivalent. */
export function ProjectRow({ project, firing }: { project: Project; firing: number }) {
  const requests = useQuery(requestsQuery(project));
  const total = requests.data === undefined ? null : sum(requests.data);
  return (
    <ProjectCard
      id={project.id}
      name={project.name}
      detail={`${regionName(project.region)} · requests in 24h`}
      value={total === null ? undefined : compact(total)}
      values={requests.data?.map((point) => point.value)}
      loading={requests.data === undefined && !requests.isError}
      firing={firing}
      label={`${project.name}, ${regionName(project.region)}${total === null ? '' : `, ${compact(total)} requests in 24 hours`}`}
    />
  );
}
