import { Query } from 'react-native-appwrite';

import { call, demo } from '@/appwrite/client';
import { mockMembers } from '@/escalations/mock';

/** A confirmed member of an organization, whom an escalation step can name. */
export type Member = { userId: string; name: string; email: string };

type Membership = { userId: string; userName: string; userEmail: string; confirm: boolean };

const page = 100;

/** The organization's confirmed members, as the console lists them for escalation steps. */
export async function listMembers(organizationId: string): Promise<Member[]> {
  if (demo) {
    return [...(mockMembers[organizationId] ?? [])];
  }
  const memberships: Membership[] = [];
  let cursor: string | null = null;
  do {
    const reply: { memberships: (Membership & { $id: string })[] } = await call(
      'get',
      `/teams/${encodeURIComponent(organizationId)}/memberships`,
      {
        queries: [Query.limit(page), ...(cursor === null ? [] : [Query.cursorAfter(cursor)])],
        total: false,
      },
    );
    memberships.push(...reply.memberships);
    cursor = reply.memberships.length === page ? reply.memberships[page - 1].$id : null;
  } while (cursor !== null);
  return memberships
    .filter((membership) => membership.confirm && membership.userId !== '')
    .map((membership) => ({
      userId: membership.userId,
      name: membership.userName || membership.userEmail,
      email: membership.userEmail,
    }));
}

/** What the signed-in member may do in the organization, such as `monitors.write`. */
export async function listScopes(organizationId: string): Promise<string[]> {
  if (demo) {
    return ['monitors.read', 'monitors.write'];
  }
  const reply = await call<{ scopes?: string[] }>('get', `/organizations/${encodeURIComponent(organizationId)}/roles`);
  return reply.scopes ?? [];
}
