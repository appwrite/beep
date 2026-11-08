import { queryOptions } from '@tanstack/react-query';
import { Query } from 'react-native-appwrite';

import { call, demo } from '@/appwrite/client';

export type Project = { id: string; name: string; region: string };

const regionNames: Record<string, string> = {
  fra: 'Frankfurt',
  nyc: 'New York',
  sfo: 'San Francisco',
  syd: 'Sydney',
  sgp: 'Singapore',
  tor: 'Toronto',
};

export function regionName(region: string): string {
  return regionNames[region] ?? region.toUpperCase();
}

const samples: Project[] = [
  { id: 'storefront-prod', name: 'storefront-prod', region: 'fra' },
  { id: 'checkout-api', name: 'checkout-api', region: 'nyc' },
  { id: 'media-uploads', name: 'media-uploads', region: 'sgp' },
  { id: 'marketing-site', name: 'marketing-site', region: 'sfo' },
  { id: 'analytics-pipeline', name: 'analytics-pipeline', region: 'tor' },
  { id: 'mobile-backend', name: 'mobile-backend', region: 'syd' },
];

type Reply = { projects: { $id: string; name: string; region: string }[] };

const page = 100;

/** Every project, a page at a time, as an organization's list, search and top projects need them all. */
export async function listProjects(organizationId: string): Promise<Project[]> {
  if (demo) {
    return organizationId === 'acme' ? samples : [];
  }
  const projects: Project[] = [];
  let cursor: string | null = null;
  do {
    const reply: Reply = await call<Reply>('get', '/projects', {
      queries: [
        Query.equal('teamId', organizationId),
        Query.orderDesc('$updatedAt'),
        Query.limit(page),
        ...(cursor === null ? [] : [Query.cursorAfter(cursor)]),
      ],
    });
    projects.push(
      ...reply.projects.map((project) => ({ id: project.$id, name: project.name, region: project.region })),
    );
    cursor = reply.projects.length === page ? reply.projects[page - 1].$id : null;
  } while (cursor !== null);
  return projects;
}

export const projectsQuery = (organizationId: string | null) =>
  queryOptions({
    queryKey: ['projects', organizationId],
    queryFn: () => listProjects(organizationId ?? ''),
    enabled: organizationId !== null,
    staleTime: 5 * 60_000,
  });
