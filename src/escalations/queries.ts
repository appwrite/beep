import { queryOptions } from '@tanstack/react-query';

import { isForbidden, isUnavailable } from '@/appwrite/client';
import { listEscalations } from '@/escalations/api';
import { listMembers, listScopes } from '@/organizations/members';

/** A server without escalations, or a role that can't read them, won't answer differently on a retry. */
const retry = (failures: number, error: Error) => !isUnavailable(error) && !isForbidden(error) && failures < 2;

/** Keyed by organization, so switching organizations never shows another one's escalations. */
export const escalationsQuery = (organizationId: string | null) =>
  queryOptions({
    queryKey: ['escalations', organizationId],
    queryFn: () => listEscalations(organizationId ?? ''),
    enabled: organizationId !== null && organizationId !== '',
    retry,
  });

export const membersQuery = (organizationId: string | null) =>
  queryOptions({
    queryKey: ['members', organizationId],
    queryFn: () => listMembers(organizationId ?? ''),
    enabled: organizationId !== null && organizationId !== '',
    staleTime: 5 * 60_000,
    retry,
  });

export const scopesQuery = (organizationId: string | null) =>
  queryOptions({
    queryKey: ['scopes', organizationId],
    queryFn: () => listScopes(organizationId ?? ''),
    enabled: organizationId !== null && organizationId !== '',
    staleTime: 5 * 60_000,
    retry,
  });
