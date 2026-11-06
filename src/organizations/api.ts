import { Query } from 'react-native-appwrite';

import { call, demo } from '@/appwrite/client';
import { mockOrganizations } from '@/organizations/mock';

export type Organization = {
  $id: string;
  name: string;
  plan?: string;
  /** In dollars; null when no budget cap is set. */
  budget?: number | null;
  aggregationId?: string;
  cycleStart?: string;
  cycleEnd?: string;
};

type Team = {
  $id: string;
  name: string;
  billingPlanDetails?: { name?: string };
  billingBudget?: number | null;
  billingAggregationId?: string;
  billingCurrentInvoiceDate?: string;
  billingNextInvoiceDate?: string;
};

/** The console's organizations are teams, but Cloud only lists them on `/organizations`, not `/teams`. */
export async function listOrganizations(): Promise<Organization[]> {
  if (demo) {
    return mockOrganizations;
  }
  const list = await call<{ teams: Team[] }>('get', '/organizations', { queries: [Query.limit(100)] });
  return list.teams.map((team) => ({
    $id: team.$id,
    name: team.name,
    plan: team.billingPlanDetails?.name,
    budget: team.billingBudget,
    aggregationId: team.billingAggregationId,
    cycleStart: team.billingCurrentInvoiceDate,
    cycleEnd: team.billingNextInvoiceDate,
  }));
}
