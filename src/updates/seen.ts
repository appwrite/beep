import { queryOptions, useQuery } from '@tanstack/react-query';
import { Storage } from 'expo-sqlite/kv-store';
import { useCallback } from 'react';

import { queryClient } from '@/query/provider';
import { type Update, updatesQuery } from '@/updates/api';

/** The newest update date this person has opened the list on. */
const seenKey = 'updates-seen';

const seenQuery = queryOptions({
  queryKey: ['updatesSeen'],
  queryFn: async () => (await Storage.getItem(seenKey)) ?? '',
  staleTime: Infinity,
});

/** Which updates are new. Nothing counts as new on the first launch: a backlog of 200 would mean nothing. */
export function useUnread() {
  const { data: updates } = useQuery(updatesQuery);
  const { data: seen } = useQuery(seenQuery);

  const latest = updates?.[0]?.date;

  const markSeen = useCallback(() => {
    if (latest !== undefined) {
      queryClient.setQueryData(seenQuery.queryKey, latest);
      Storage.setItem(seenKey, latest);
    }
  }, [latest]);

  const isUnread = useCallback((update: Update) => Boolean(seen) && update.date > (seen as string), [seen]);

  return { isUnread, markSeen, firstRun: seen === '' };
}
