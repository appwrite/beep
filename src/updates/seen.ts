import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';

import { useSession } from '@/auth/session';
import { type Update, updatesQuery } from '@/updates/api';
import { queueReceipts, syncReceipts } from '@/appwrite/receipts';

export function useUnread() {
  const queryClient = useQueryClient();
  const { user, offline } = useSession();
  const accountId = user?.$id;
  const { data: updates } = useQuery(updatesQuery);
  const seenKey = ['receipts', 'changelog', accountId];
  const { data: seen } = useQuery({
    queryKey: seenKey,
    queryFn: () =>
      syncReceipts(
        'changelog',
        accountId!,
        !offline && queryClient.getQueryData(seenKey) === undefined ? (user ?? undefined) : undefined,
      ),
    enabled: !!accountId,
    staleTime: 0,
    refetchInterval: 60_000,
  });

  const markSlugs = useCallback(
    (slugs: string[]) => {
      if (!accountId || !slugs.length) return;
      const key = ['receipts', 'changelog', accountId];
      const previous = queryClient.getQueryData<string[]>(key) ?? [];
      const added = slugs.filter((slug) => !previous.includes(slug));
      if (!added.length) return;
      queueReceipts('changelog', accountId, added);
      queryClient.setQueryData<string[]>(key, [...previous, ...added]);
      void queryClient.invalidateQueries({ queryKey: key });
    },
    [accountId, queryClient],
  );

  const markSeen = useCallback(() => markSlugs(updates?.map((entry) => entry.slug) ?? []), [markSlugs, updates]);
  const isUnread = (update: Update) => seen !== undefined && !seen.includes(update.slug);
  return { isUnread, markSeen, markSlugs };
}
