import { useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useCallback, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';

import { formatDateTime } from '@/alerts/format';
import { Card } from '@/components/card';
import { Label } from '@/components/label';
import { ScreenToolbar } from '@/organizations/header';
import { statusPage, statusQuery } from '@/status/api';
import { fonts, radius, space } from '@/theme/tokens';
import { usePalette } from '@/theme/use-palette';
import { formatUpdateDate, type Update, updatesQuery } from '@/updates/api';
import { useUnread } from '@/updates/seen';

function UpdateRow({ update, unread }: { update: Update; unread: boolean }) {
  const palette = usePalette();
  return (
    <Card
      label={`${unread ? 'New: ' : ''}${update.title}, ${formatUpdateDate(update.date)}`}
      onPress={() => router.push({ pathname: '/updates/[slug]', params: { slug: update.slug } })}>
      {update.cover !== null && (
        <Image source={update.cover} style={styles.cover} contentFit="cover" transition={150} />
      )}
      <View style={styles.meta}>
        {unread && <View style={[styles.dot, { backgroundColor: palette.foreground.accent }]} />}
        <Text style={[styles.date, { color: palette.foreground.tertiary }]}>{formatUpdateDate(update.date)}</Text>
      </View>
      <Text style={[styles.title, { color: palette.foreground.primary }]}>{update.title}</Text>
      {update.description !== '' && (
        <Text style={[styles.description, { color: palette.foreground.secondary }]} numberOfLines={2}>
          {update.description}
        </Text>
      )}
    </Card>
  );
}

export default function Updates() {
  const palette = usePalette();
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
        contentContainerStyle={styles.list}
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
  cover: {
    width: '100%',
    aspectRatio: 16 / 9,
    borderRadius: radius.m,
    marginBottom: space.s,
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
  title: {
    fontFamily: fonts.brand,
    fontWeight: '500',
    fontSize: 18,
  },
  incident: {
    fontSize: 16,
  },
  description: {
    fontSize: 14,
    lineHeight: 20,
  },
  empty: {
    textAlign: 'center',
    fontSize: 15,
    padding: space.xxl,
  },
});
