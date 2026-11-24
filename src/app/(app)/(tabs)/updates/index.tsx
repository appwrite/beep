import { useQuery } from '@tanstack/react-query';
import { useFocusEffect } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useCallback, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';

import { formatDateTime } from '@/alerts/format';
import { statusPage } from '@/appwrite/urls';
import { Card } from '@/components/card';
import { Heading } from '@/components/label';
import { ScreenToolbar } from '@/organizations/header';
import { statusQuery } from '@/status/api';
import { fonts, space } from '@/theme/tokens';
import { useLayout } from '@/theme/use-layout';
import { usePalette } from '@/theme/use-palette';
import { updatesQuery } from '@/updates/api';
import { useUnread } from '@/updates/seen';
import { UpdateRow } from '@/updates/update-row';

export default function Updates() {
  const palette = usePalette();
  const layout = useLayout();
  const updates = useQuery(updatesQuery);
  const status = useQuery(statusQuery);
  const { isUnread, markSeen } = useUnread();
  const [refreshing, setRefreshing] = useState(false);

  // Dots stay while the list is open, and clear for next time.
  useFocusEffect(useCallback(() => markSeen, [markSeen]));

  async function refresh() {
    setRefreshing(true);
    await Promise.all([updates.refetch(), status.refetch()]);
    setRefreshing(false);
  }

  const incidents = status.data?.incidents ?? [];
  // Incidents sit above the list, so it waits for them rather than being pushed down by them.
  const waiting = status.data === undefined && status.fetchStatus === 'fetching';

  return (
    <>
      <ScreenToolbar organizations={false} />
      <FlatList
        contentInsetAdjustmentBehavior="automatic"
        style={{ backgroundColor: palette.background.default }}
        contentContainerStyle={[styles.list, layout.reading]}
        data={waiting ? [] : (updates.data ?? [])}
        keyExtractor={(update) => update.slug}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}
        ListHeaderComponent={
          incidents.length > 0 ? (
            <View style={styles.incidents}>
              <Heading>Cloud status</Heading>
              {incidents.map((incident) => (
                <Card
                  key={incident.id}
                  label={`Ongoing: ${incident.title}`}
                  onPress={() => WebBrowser.openBrowserAsync(statusPage)}>
                  <View style={styles.meta}>
                    <View style={[styles.dot, { backgroundColor: palette.foreground.warning }]} />
                    <Text style={[styles.date, { color: palette.foreground.tertiary }]}>
                      Ongoing · {formatDateTime(incident.startedAt)}
                    </Text>
                  </View>
                  <Text style={[styles.incident, { color: palette.foreground.primary }]}>{incident.title}</Text>
                </Card>
              ))}
              <Heading>Changelog</Heading>
            </View>
          ) : undefined
        }
        ListEmptyComponent={
          <Text style={[styles.empty, { color: palette.foreground.tertiary }]}>
            {updates.error === null || waiting ? 'Loading updates…' : 'Couldn’t load the changelog. Pull to retry.'}
          </Text>
        }
        renderItem={({ item }) => <UpdateRow update={item} unread={isUnread(item)} />}
      />
    </>
  );
}

const styles = StyleSheet.create({
  list: {
    padding: space.l,
    gap: space.m,
  },
  incidents: {
    gap: space.m,
  },
  meta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  date: {
    fontSize: 13,
    fontWeight: '500',
  },
  incident: {
    fontFamily: fonts.brand,
    fontWeight: '500',
    fontSize: 17,
  },
  empty: {
    textAlign: 'center',
    fontSize: 15,
    padding: space.xxl,
  },
});
