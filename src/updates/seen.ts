import { queryOptions, useQuery } from '@tanstack/react-query';
import { Storage } from 'expo-sqlite/kv-store';
import { useCallback, useEffect } from 'react';

import { queryClient } from '@/query/provider';
import { type Update, updatesQuery } from '@/updates/api';

/** The updates this person has had the chance to see, by slug, since several can share a date. */
const seenKey = 'updates-seen-slugs';

const seenQuery = queryOptions({
  queryKey: ['updatesSeen'],
  queryFn: async (): Promise<string[] | null> => {
    const stored = await Storage.getItem(seenKey);
    return stored === null ? null : (JSON.parse(stored) as string[]);
  },
  staleTime: Infinity,
});

/** Which updates are new. The first launch only sets the baseline: a backlog of 50 new entries would mean nothing. */
export function useUnread() {
  const { data: updates } = useQuery(updatesQuery);
  const { data: seen } = useQuery(seenQuery);

  const markSeen = useCallback(() => {
    if (updates !== undefined) {
      const slugs = updates.map((update) => update.slug);
      queryClient.setQueryData(seenQuery.queryKey, slugs);
      Storage.setItem(seenKey, JSON.stringify(slugs));
    }
  }, [updates]);

  useEffect(() => {
    if (seen === null) {
      markSeen();
    }
  }, [seen, markSeen]);

  const isUnread = useCallback((update: Update) => seen != null && !seen.includes(update.slug), [seen]);

  return { isUnread, markSeen };
}
