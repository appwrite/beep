import { queryOptions } from '@tanstack/react-query';

import { demo } from '@/appwrite/client';
import { mockUpdates } from '@/updates/mock';

const feed = 'https://appwrite.io/changelog.json';

export type Update = {
  slug: string;
  title: string;
  /** `YYYY-MM-DD`. */
  date: string;
  description: string;
  tags: string[];
  /** Absolute. */
  cover: string | null;
  url: string;
  /** GitHub-flavoured Markdown. */
  body: string;
};

export async function listUpdates(): Promise<Update[]> {
  if (demo) {
    return mockUpdates;
  }
  const response = await fetch(feed);
  if (!response.ok) {
    throw new Error('Couldn’t load the changelog.');
  }
  return ((await response.json()) as { entries: Update[] }).entries;
}

export const updatesQuery = queryOptions({
  queryKey: ['updates'],
  queryFn: listUpdates,
  staleTime: 60 * 60_000,
});

const date = new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });

export function formatUpdateDate(value: string): string {
  return date.format(new Date(`${value}T00:00:00Z`));
}
