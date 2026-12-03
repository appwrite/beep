import { useQueryClient } from '@tanstack/react-query';

import { type MonitorChange, updateMonitor } from '@/alerts/api';
import { refuse } from '@/alerts/editable';
import { isSameMonitor, type Monitor } from '@/alerts/model';
import { monitorsQuery } from '@/alerts/queries';
import { isForbidden } from '@/appwrite/client';
import { projectsQuery } from '@/projects/api';

/**
 * Changes a monitor in its project, then puts the monitor the server returns in the organization's list, so every
 * screen that shows it reads the change without a refresh.
 */
export function useMonitorUpdate(organizationId: string) {
  const client = useQueryClient();
  return async (monitor: Monitor, change: MonitorChange): Promise<Monitor> => {
    const projects = await client.fetchQuery(projectsQuery(organizationId));
    const project = projects.find((entry) => entry.id === monitor.projectId);
    if (project === undefined) {
      throw new Error('This monitor’s project is no longer in the organization.');
    }
    let updated: Monitor;
    try {
      updated = await updateMonitor(project, monitor, change);
    } catch (caught) {
      if (isForbidden(caught)) {
        refuse(organizationId, monitor.projectId);
      }
      throw caught;
    }
    client.setQueryData(monitorsQuery(organizationId).queryKey, (list) =>
      list?.map((entry) => (isSameMonitor(entry, updated) ? updated : entry)),
    );
    return updated;
  };
}
