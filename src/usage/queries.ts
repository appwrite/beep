import { queryOptions, skipToken } from '@tanstack/react-query';

import type { ProjectScope } from '@/appwrite/client';
import { loadProjectUsage, loadRequests, loadResources } from '@/usage/project';
import type { RangeId } from '@/usage/series';

export const projectUsageQuery = (project: ProjectScope | null, range: RangeId) =>
  queryOptions({
    queryKey: ['projectUsage', project?.id, range],
    queryFn: project === null ? skipToken : () => loadProjectUsage(project, range),
    staleTime: 5 * 60_000,
  });

export const requestsQuery = (project: ProjectScope) =>
  queryOptions({
    queryKey: ['requests', project.id],
    queryFn: () => loadRequests(project),
    staleTime: 5 * 60_000,
  });

export const resourcesQuery = (project: ProjectScope | null) =>
  queryOptions({
    queryKey: ['resources', project?.id],
    queryFn: project === null ? skipToken : () => loadResources(project),
    staleTime: 15 * 60_000,
  });
