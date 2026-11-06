import { useQuery } from '@tanstack/react-query';
import * as SecureStore from 'expo-secure-store';
import { createContext, type ReactNode, use, useCallback, useEffect, useMemo, useState } from 'react';

import { listOrganizations, type Organization } from '@/organizations/api';

/** The organization picked last, kept across launches. */
const organizationKey = 'organization';

type State = {
  organizations: Organization[];
  organization: Organization | null;
  error: Error | null;
  /** The list has come back, so an empty one means the account has no organizations. */
  loaded: boolean;
  select: (organizationId: string) => void;
  reload: () => Promise<unknown>;
};

const OrganizationContext = createContext<State | null>(null);

export function useOrganization(): State {
  const state = use(OrganizationContext);
  if (state === null) {
    throw new Error('useOrganization must be used inside OrganizationProvider');
  }
  return state;
}

export function OrganizationProvider({ children }: { children: ReactNode }) {
  const query = useQuery({ queryKey: ['organizations'], queryFn: listOrganizations });
  const [selectedId, setSelectedId] = useState<string | null>(null);

  useEffect(() => {
    SecureStore.getItemAsync(organizationKey).then((stored) => setSelectedId((current) => current ?? stored));
  }, []);

  const select = useCallback((organizationId: string) => {
    setSelectedId(organizationId);
    SecureStore.setItemAsync(organizationKey, organizationId);
  }, []);

  const { data, error, refetch } = query;
  const organizations = useMemo(() => data ?? [], [data]);
  const organization = organizations.find((entry) => entry.$id === selectedId) ?? organizations[0] ?? null;
  const loaded = data !== undefined;

  const value = useMemo(
    () => ({ organizations, organization, error, loaded, select, reload: refetch }),
    [organizations, organization, error, loaded, select, refetch],
  );

  return <OrganizationContext value={value}>{children}</OrganizationContext>;
}
