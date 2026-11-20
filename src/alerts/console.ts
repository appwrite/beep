import { isBudget, type Monitor } from '@/alerts/model';
import { consoleUrl } from '@/appwrite/client';

/** Where the console edits a monitor: the monitor in its project, or billing, where budget alerts are set. */
export function monitorConsoleUrl(monitor: Monitor, organizationId: string): string {
  if (isBudget(monitor)) {
    return `${consoleUrl}/organization-${organizationId}/billing`;
  }
  return `${consoleUrl}/projects/${encodeURIComponent(monitor.projectId)}/usage/monitors?monitor=${encodeURIComponent(monitor.$id)}`;
}
