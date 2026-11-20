import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';

import { projectsQuery } from '@/projects/api';

/** Project names by ID. Monitors and probe monitors' alerts carry only the project ID. */
export function useProjectNames(organizationId: string | null): Map<string, string> {
  const projects = useQuery(projectsQuery(organizationId));
  return useMemo(() => new Map((projects.data ?? []).map((project) => [project.id, project.name])), [projects.data]);
}
