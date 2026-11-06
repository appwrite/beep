import { queryOptions } from '@tanstack/react-query';

import { demo } from '@/appwrite/client';

export const statusPage = 'https://appwrite.online';

export type Incident = { id: string; title: string; startedAt: string };

export type CloudStatus = { state: string; incidents: Incident[] };

type Resource = { id?: unknown; type?: unknown; attributes?: Record<string, unknown> };

/**
 * The status page's public JSON, which the console reads too but which has no documented contract: anything
 * missing or unexpected reads as no information, never as a crash. Only ongoing incidents are kept.
 */
export function readStatus(body: unknown): CloudStatus | null {
  const root = body as { data?: Resource; included?: unknown } | null;
  const state = root?.data?.attributes?.aggregate_state;
  if (typeof state !== 'string') {
    return null;
  }
  const included: Resource[] = Array.isArray(root?.included) ? root.included : [];
  const incidents: Incident[] = [];
  for (const entry of included) {
    const fields = entry.attributes;
    if (
      entry.type !== 'status_report' ||
      fields?.aggregate_state === 'resolved' ||
      typeof fields?.title !== 'string' ||
      typeof fields.starts_at !== 'string'
    ) {
      continue;
    }
    incidents.push({ id: String(entry.id), title: fields.title, startedAt: fields.starts_at });
  }
  incidents.sort((a, b) => b.startedAt.localeCompare(a.startedAt));
  return { state, incidents };
}

export async function loadStatus(): Promise<CloudStatus | null> {
  if (demo) {
    return readStatus({
      data: { attributes: { aggregate_state: 'degraded' } },
      included: [
        {
          id: 'realtime',
          type: 'status_report',
          attributes: {
            title: 'Delayed Realtime events',
            starts_at: new Date(Date.now() - 1_800_000).toISOString(),
            aggregate_state: 'investigating',
          },
        },
        {
          id: 'sites',
          type: 'status_report',
          attributes: {
            title: 'Static sites returned 500 errors',
            starts_at: new Date(Date.now() - 2 * 86_400_000).toISOString(),
            aggregate_state: 'resolved',
          },
        },
      ],
    });
  }
  const response = await fetch(`${statusPage}/index.json`);
  return readStatus(await response.json());
}

export function statusLabel(status: CloudStatus | null | undefined): string {
  if (status === null || status === undefined) {
    return 'Status unavailable';
  }
  switch (status.state) {
    case 'operational':
      return 'All systems operational';
    case 'maintenance':
      return 'Scheduled maintenance';
    case 'degraded':
      return 'Degraded performance';
    case 'downtime':
      return 'Service disruption';
    default:
      return status.state;
  }
}

export const statusQuery = queryOptions({ queryKey: ['status'], queryFn: loadStatus, staleTime: 60_000 });
