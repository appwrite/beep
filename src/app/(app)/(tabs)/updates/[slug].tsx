import { useIsRestoring, useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { EnrichedMarkdownText } from 'react-native-enriched-markdown';

import { changelog } from '@/appwrite/urls';
import { fonts, radius, space } from '@/theme/tokens';
import { useLayout } from '@/theme/use-layout';
import { usePalette } from '@/theme/use-palette';
import { formatUpdateDate, updatesQuery } from '@/updates/api';
import { MissingUpdate } from '@/updates/missing-update';
import { splitResources } from '@/updates/resources';

import { useUnread } from '@/updates/seen';

const retry = 5_000;
const patience = 60_000;

export default function UpdateDetail() {
  const palette = usePalette();
  const layout = useLayout();
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const [expired, setExpired] = useState<string | null>(null);
  const restoring = useIsRestoring();
  // A push names an entry the feed has, but the copy on hand can be older: the stored list is restored over a fresh
  // one when a push launches the app, and the website may still be serving the old feed to this device. So a missing
  // entry is fetched for every few seconds for a minute before it's called missing.
  const waiting = expired !== slug;
  const updates = useQuery({
    ...updatesQuery,
    refetchInterval: (query) => (waiting && !query.state.data?.some((entry) => entry.slug === slug) ? retry : false),
  });
  const update = updates.data?.find((entry) => entry.slug === slug);
  const { markSlugs } = useUnread();
  useEffect(() => {
    if (update) markSlugs([update.slug]);
  }, [markSlugs, update]);

  const missing = !restoring && update === undefined;
  const refetch = updates.refetch;

  useEffect(() => {
    if (!missing || !waiting) {
      return;
    }
    void refetch();
    const timer = setTimeout(() => setExpired(slug), patience);
    return () => clearTimeout(timer);
  }, [missing, waiting, slug, refetch]);

  if (update === undefined) {
    return (
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        style={{ backgroundColor: palette.background.default }}
        contentContainerStyle={layout.reading}>
        <MissingUpdate
          state={updates.isFetching || waiting ? 'loading' : updates.isError ? 'failed' : 'missing'}
          onRetry={() => setExpired(null)}
          onRead={() => WebBrowser.openBrowserAsync(`${changelog}/entry/${encodeURIComponent(slug)}`)}
        />
      </ScrollView>
    );
  }

  const { body, links } = splitResources(update.body);
  const paragraph = { color: palette.foreground.secondary, fontSize: 16, lineHeight: 24 };
  const heading = { color: palette.foreground.primary, fontFamily: fonts.brand, fontWeight: '500' as const };

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      style={{ backgroundColor: palette.background.default }}
      contentContainerStyle={[styles.content, layout.reading]}>
      {update.cover !== null && (
        <Image source={update.cover} style={styles.cover} contentFit="cover" transition={150} />
      )}
      <Text style={[styles.date, { color: palette.foreground.tertiary }]}>{formatUpdateDate(update.date)}</Text>
      <Text style={[styles.title, { color: palette.foreground.primary }]}>{update.title}</Text>
      {body.length > 0 && (
        <EnrichedMarkdownText
          markdown={body}
          flavor="github"
          onLinkPress={({ url }) => WebBrowser.openBrowserAsync(url)}
          markdownStyle={{
            paragraph,
            h1: { ...heading, fontSize: 24 },
            h2: { ...heading, fontSize: 21 },
            h3: { ...heading, fontSize: 18 },
            list: { ...paragraph, bulletColor: palette.foreground.tertiary, markerColor: palette.foreground.tertiary },
            link: { color: palette.foreground.accent, underline: true },
            strong: { color: palette.foreground.primary },
            code: {
              color: palette.foreground.primary,
              backgroundColor: palette.background.secondary,
              borderColor: palette.border.neutral,
              fontFamily: fonts.mono,
            },
            codeBlock: {
              color: palette.foreground.primary,
              backgroundColor: palette.background.secondary,
              borderColor: palette.border.neutral,
              fontFamily: fonts.mono,
              fontSize: 13,
              borderRadius: radius.m,
              padding: space.m,
              syntaxColors: Object.fromEntries(
                [
                  'keyword',
                  'operator',
                  'string',
                  'number',
                  'constant',
                  'function',
                  'type',
                  'variable',
                  'property',
                  'tag',
                  'attribute',
                  'embedded',
                  'punctuation',
                ].map((token) => [token, palette.foreground.primary]),
              ),
            },
          }}
        />
      )}
      {links.length > 0 && (
        <View style={[styles.resources, { backgroundColor: palette.surface.card, borderColor: palette.border.strong }]}>
          {links.map(({ title, url }, index) => (
            <Pressable
              key={index}
              accessibilityRole="link"
              accessibilityLabel={title}
              onPress={() => WebBrowser.openBrowserAsync(url)}
              style={({ pressed }) => [
                styles.resource,
                index > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: palette.border.strong },
                pressed && { backgroundColor: palette.overlay.pressed },
              ]}>
              <Text style={[styles.resourceTitle, { color: palette.foreground.primary }]}>{title}</Text>
              <Text accessible={false} style={{ color: palette.foreground.tertiary, fontSize: 18 }}>
                ↗
              </Text>
            </Pressable>
          ))}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: space.l,
    gap: space.m,
    paddingBottom: space.xxl,
  },
  resources: { borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.m, overflow: 'hidden' },
  resource: {
    minHeight: 50,
    paddingHorizontal: space.l,
    paddingVertical: space.m,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.l,
  },
  resourceTitle: { flex: 1, fontSize: 16, fontWeight: '600' },
  cover: {
    aspectRatio: 16 / 9,
    borderRadius: radius.m,
  },
  date: {
    fontFamily: fonts.mono,
    fontSize: 12,
  },
  title: {
    fontFamily: fonts.brand,
    fontWeight: '500',
    fontSize: 30,
    letterSpacing: -0.4,
  },
});
