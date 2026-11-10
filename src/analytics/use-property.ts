import { useQuery } from '@tanstack/react-query';

import { propertiesQuery } from '@/analytics/queries';
import { useOrganization } from '@/organizations/context';
import { projectsQuery } from '@/projects/api';

/** The project and property a route names, and why they're missing once their lists have loaded. */
export function useProperty(projectId: string, propertyId: string) {
  const { organization } = useOrganization();
  const organizationId = organization?.$id ?? null;
  const projects = useQuery(projectsQuery(organizationId));
  const project = projects.data?.find((entry) => entry.id === projectId) ?? null;
  const properties = useQuery(propertiesQuery(project));
  const property = properties.data?.find((entry) => entry.id === propertyId) ?? null;
  const missing =
    project === null && projects.data !== undefined
      ? 'Project not found in this organization.'
      : (properties.error?.message ??
        (property === null && properties.data !== undefined ? 'Property not found in this project.' : null));
  return { organizationId, project, property, properties, missing };
}
