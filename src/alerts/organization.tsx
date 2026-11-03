import * as SecureStore from 'expo-secure-store';
import { createContext, type ReactNode, use, useCallback, useEffect, useMemo, useState } from 'react';

import { listOrganizations, type Organization } from '@/alerts/api';

/** The organization picked last, kept across launches. */
const organizationKey = 'organization';

type State = {
  organizations: Organization[];
  organization: Organization | null;
  error: Error | null;
  select: (organizationId: string) => void;
  reload: () => Promise<void>;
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
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [error, setError] = useState<Error | null>(null);

  const load = useCallback(
    () =>
      Promise.all([listOrganizations(), SecureStore.getItemAsync(organizationKey)]).then(
        ([list, stored]) => {
          setOrganizations(list);
          setSelectedId((current) => current ?? stored);
          setError(null);
        },
        (caught: unknown) => setError(caught instanceof Error ? caught : new Error(String(caught))),
      ),
    [],
  );

  useEffect(() => {
    load();
  }, [load]);

  const select = useCallback((organizationId: string) => {
    setSelectedId(organizationId);
    SecureStore.setItemAsync(organizationKey, organizationId);
  }, []);

  const organization = organizations.find((entry) => entry.$id === selectedId) ?? organizations[0] ?? null;

  const value = useMemo(
    () => ({ organizations, organization, error, select, reload: load }),
    [organizations, organization, error, select, load],
  );

  return <OrganizationContext value={value}>{children}</OrganizationContext>;
}
