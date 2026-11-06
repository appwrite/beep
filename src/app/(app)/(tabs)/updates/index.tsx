import { useQuery } from '@tanstack/react-query';
import { useFocusEffect } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useCallback, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';

import { formatDateTime } from '@/alerts/format';
import { Card } from '@/components/card';
import { Label } from '@/components/label';
import { ScreenToolbar } from '@/organizations/header';
import { statusPage, statusQuery } from '@/status/api';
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

  return (
    <>
      <ScreenToolbar organizations={false} />
      <FlatList
        contentInsetAdjustmentBehavior="automatic"
        style={{ backgroundColor: palette.background.default }}
        contentContainerStyle={[styles.list, layout.reading]}
        data={updates.data ?? []}
        keyExtractor={(update) => update.slug}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}
        ListHeaderComponent={
          incidents.length > 0 ? (
            <View style={styles.incidents}>
              <Label inset>Cloud status</Label>
              {incidents.map((incident) => (
                <Card
                  key={incident.id}
                  label={`${incident.active ? 'Ongoing' : 'Resolved'}: ${incident.title}`}
                  onPress={() => WebBrowser.openBrowserAsync(statusPage)}>
                  <View style={styles.meta}>
                    <View
                      style={[
                        styles.dot,
                        { backgroundColor: incident.active ? palette.foreground.warning : palette.foreground.success },
                      ]}
                    />
                    <Text style={[styles.date, { color: palette.foreground.tertiary }]}>
                      {incident.active ? 'Ongoing' : 'Resolved'} · {formatDateTime(incident.startedAt)}
                    </Text>
                  </View>
                  <Text style={[styles.incident, { color: palette.foreground.primary }]}>{incident.title}</Text>
                </Card>
              ))}
              <Label inset>Changelog</Label>
            </View>
          ) : undefined
        }
        ListEmptyComponent={
          <Text style={[styles.empty, { color: palette.foreground.tertiary }]}>
            {updates.error === null ? 'Loading updates…' : 'Couldn’t load the changelog. Pull to retry.'}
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
    gap: space.s,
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
    fontFamily: fonts.mono,
    fontSize: 12,
  },
  incident: {
    fontSize: 16,
  },
  empty: {
    textAlign: 'center',
    fontSize: 15,
    padding: space.xxl,
  },
});
