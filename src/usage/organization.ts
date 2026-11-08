import { call, demo } from '@/appwrite/client';
import type { Unit } from '@/usage/format';
import { wave } from '@/usage/mock';
import type { Point } from '@/usage/series';

/** One project's share of the current cycle. */
export type ProjectShare = { projectId: string; bandwidth: number; executions: number; storage: number };

export type OrganizationMetric = {
  id: 'bandwidth' | 'executions' | 'users';
  label: string;
  unit: Unit;
  total: number;
  points: Point[];
};

export type OrganizationUsage = {
  metrics: OrganizationMetric[];
  storage: number;
  projects: ProjectShare[];
};

type Day = { date: string; value: number | string };

type Reply = {
  bandwidth: Day[];
  executions: Day[];
  /** A day's count of every user the organization has, not the users added that day. */
  users: Day[];
  usersTotal: number;
  storageTotal: number;
  projects: ProjectShare[];
};

/** The route fills the cycle out to its last day, so days still to come are dropped rather than drawn as zeros. */
function past(days: Day[], now: number): Point[] {
  return days
    .map((entry) => ({ time: new Date(entry.date).getTime(), value: Number(entry.value) }))
    .filter((point) => point.time <= now);
}

function total(points: Point[]): number {
  return points.reduce((sum, point) => sum + point.value, 0);
}

function metric(
  id: OrganizationMetric['id'],
  label: string,
  unit: Unit,
  points: Point[],
  sum = total(points),
): OrganizationMetric {
  return { id, label, unit, points, total: sum };
}

function demoUsage(): OrganizationUsage {
  const day = 86_400_000;
  const to = Date.now();
  const from = to - 13 * day;
  const users = wave(3, from, to, day, 12_800);
  return {
    metrics: [
      metric('bandwidth', 'Bandwidth', 'bytes', wave(1, from, to, day, 9_400_000_000)),
      metric('executions', 'Executions', 'count', wave(2, from, to, day, 142_000)),
      metric('users', 'Users', 'count', users, users.at(-1)?.value ?? 0),
    ],
    storage: 214_000_000_000,
    projects: [
      { projectId: 'storefront-prod', bandwidth: 86_000_000_000, executions: 310_000, storage: 92_000_000_000 },
      { projectId: 'checkout-api', bandwidth: 41_000_000_000, executions: 1_120_000, storage: 12_000_000_000 },
      { projectId: 'media-uploads', bandwidth: 23_000_000_000, executions: 9_400, storage: 110_000_000_000 },
    ],
  };
}

/**
 * The organization's current cycle. The route asks every project's region, so it's slow on a large organization,
 * and a region that fails just leaves that project out of the totals.
 */
export async function loadOrganizationUsage(organizationId: string): Promise<OrganizationUsage> {
  if (demo) {
    return demoUsage();
  }
  const reply = await call<Reply>('get', `/organizations/${encodeURIComponent(organizationId)}/usage`);
  const now = Date.now();
  return {
    metrics: [
      metric('bandwidth', 'Bandwidth', 'bytes', past(reply.bandwidth, now)),
      metric('executions', 'Executions', 'count', past(reply.executions, now)),
      metric('users', 'Users', 'count', past(reply.users, now), Number(reply.usersTotal)),
    ],
    storage: Number(reply.storageTotal),
    projects: reply.projects,
  };
}
