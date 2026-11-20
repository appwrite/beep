import { useQueryClient } from '@tanstack/react-query';

import { updateThreshold } from '@/alerts/api';
import type { Monitor } from '@/alerts/model';
import { monitorsQuery } from '@/alerts/queries';
import { projectsQuery } from '@/projects/api';

/**
 * Changes a usage monitor's threshold in its project, then puts the monitor the server returns in the organization's
 * list, so the alert screens read the new threshold without a refresh.
 */
export function useThresholdChange(organizationId: string) {
  const client = useQueryClient();
  return async (monitor: Monitor, threshold: number): Promise<Monitor> => {
    const projects = await client.fetchQuery(projectsQuery(organizationId));
    const project = projects.find((entry) => entry.id === monitor.projectId);
    if (project === undefined) {
      throw new Error('This monitor’s project is no longer in the organization.');
    }
    const updated = await updateThreshold(project, monitor, threshold);
    client.setQueryData(monitorsQuery(organizationId).queryKey, (list) =>
      list?.map((entry) => (entry.$id === updated.$id ? updated : entry)),
    );
    return updated;
  };
}
