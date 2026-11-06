import type { Organization } from '@/organizations/api';

const month = (offset: number) => {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + offset, 1)).toISOString();
};

export const mockOrganizations: Organization[] = [
  {
    $id: 'acme',
    name: 'Acme Inc',
    plan: 'Pro',
    budget: 150,
    aggregationId: 'current',
    cycleStart: month(0),
    cycleEnd: month(1),
  },
  {
    $id: 'personal',
    name: 'Personal projects',
    plan: 'Free',
    budget: null,
    aggregationId: 'current',
    cycleStart: month(0),
    cycleEnd: month(1),
  },
];
