import { queryOptions } from '@tanstack/react-query';

import { call, demo, isForbidden } from '@/appwrite/client';
import type { Organization } from '@/organizations/api';

export type Spend = {
  /** Charges so far this billing cycle, in dollars, before credits. */
  amount: number;
  credits: number;
};

/**
 * What the current cycle has cost so far. Only owners and billing members can read it, so anyone else gets
 * null and the app leaves the card out rather than showing them an error.
 */
export async function loadSpend(organization: Organization): Promise<Spend | null> {
  if (demo) {
    return { amount: 118.42, credits: 0 };
  }
  if (!organization.aggregationId) {
    return null;
  }
  const id = encodeURIComponent(organization.$id);
  try {
    const [aggregation, credits] = await Promise.all([
      call<{ amount: number }>('get', `/organizations/${id}/aggregations/${organization.aggregationId}`),
      call<{ available: number }>('get', `/organizations/${id}/credits/available`),
    ]);
    return { amount: Number(aggregation.amount), credits: Number(credits.available) };
  } catch (error) {
    if (isForbidden(error)) {
      return null;
    }
    throw error;
  }
}

export const spendQuery = (organization: Organization | null) =>
  queryOptions({
    queryKey: ['spend', organization?.$id],
    queryFn: () => loadSpend(organization as Organization),
    enabled: organization !== null,
    staleTime: 15 * 60_000,
  });
