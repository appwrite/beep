import { queryOptions } from '@tanstack/react-query';

import { demo } from '@/appwrite/client';
import { changelog } from '@/appwrite/urls';
import { mockUpdates } from '@/updates/mock';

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
  // The feed is served with a one-hour max-age, so the URL cache would hide an entry a push just announced.
  const response = await fetch(`${changelog}.json`, { cache: 'no-cache' });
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
