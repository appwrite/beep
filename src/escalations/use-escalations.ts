import { useQuery } from '@tanstack/react-query';
import { useCallback } from 'react';

import { membersQuery, scopesQuery } from '@/escalations/queries';

/**
 * Whether the member's role may change the organization's escalations. Until the server says, controls stay hidden;
 * when it can't say, they show and the server decides.
 */
export function useCanManageEscalations(organizationId: string | null): boolean {
  const scopes = useQuery(scopesQuery(organizationId));
  if (scopes.data !== undefined) {
    // Newer servers give escalations a scope of their own, and still accept `monitors.write` for them.
    return scopes.data.includes('escalations.write') || scopes.data.includes('monitors.write');
  }
  return scopes.isError;
}

/** A member's name by their user ID, or the ID for someone who left or can't be read. */
export function useMemberName(organizationId: string | null): (userId: string) => string {
  const members = useQuery(membersQuery(organizationId));
  return useCallback(
    (userId: string) => members.data?.find((member) => member.userId === userId)?.name ?? userId,
    [members.data],
  );
}
