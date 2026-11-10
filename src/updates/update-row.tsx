import { Image } from 'expo-image';
import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { Card } from '@/components/card';
import { fonts, radius, space } from '@/theme/tokens';
import { usePalette } from '@/theme/use-palette';
import { formatUpdateDate, type Update } from '@/updates/api';

export function UpdateRow({ update, unread }: { update: Update; unread: boolean }) {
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

/** Holds an entry's place on Home while the changelog loads. */
export function UpdatePlaceholder() {
  const palette = usePalette();
  return (
    <Card>
      <View style={[styles.cover, { backgroundColor: palette.background.secondary }]} />
      <Text style={styles.date}> </Text>
      <Text style={styles.title} numberOfLines={2}>
        {' \n '}
      </Text>
      <Text style={styles.description} numberOfLines={2}>
        {' \n '}
      </Text>
    </Card>
  );
}

const styles = StyleSheet.create({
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
    fontSize: 13,
    fontWeight: '500',
  },
  title: {
    fontFamily: fonts.brand,
    fontWeight: '500',
    fontSize: 18,
    letterSpacing: -0.2,
  },
  description: {
    fontSize: 14,
    lineHeight: 20,
  },
});
