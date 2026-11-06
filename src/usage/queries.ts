import { queryOptions } from '@tanstack/react-query';

import type { ProjectScope } from '@/appwrite/client';
import { loadOrganizationUsage } from '@/usage/organization';
import { loadProjectUsage, loadRequests, loadResources } from '@/usage/project';
import type { RangeId } from '@/usage/series';

export const organizationUsageQuery = (organizationId: string | null) =>
  queryOptions({
    queryKey: ['organizationUsage', organizationId],
    queryFn: () => loadOrganizationUsage(organizationId ?? ''),
    enabled: organizationId !== null,
    // Every read fans out to each project's region, and the numbers move by the hour.
    staleTime: 15 * 60_000,
  });

export const projectUsageQuery = (project: ProjectScope | null, range: RangeId) =>
  queryOptions({
    queryKey: ['projectUsage', project?.id, range],
    queryFn: () => loadProjectUsage(project as ProjectScope, range),
    enabled: project !== null,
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
    queryFn: () => loadResources(project as ProjectScope),
    enabled: project !== null,
    staleTime: 15 * 60_000,
  });
