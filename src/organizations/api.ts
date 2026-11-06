import { Query } from 'react-native-appwrite';

import { call, demo } from '@/appwrite/client';
import { mockOrganizations } from '@/organizations/mock';

export type Organization = { $id: string; name: string };

/** The console's organizations are teams, but Cloud only lists them on `/organizations`, not `/teams`. */
export async function listOrganizations(): Promise<Organization[]> {
  if (demo) {
    return mockOrganizations;
  }
  const list = await call<{ teams: Organization[] }>('get', '/organizations', { queries: [Query.limit(100)] });
  return list.teams.map((team) => ({ $id: team.$id, name: team.name }));
}
