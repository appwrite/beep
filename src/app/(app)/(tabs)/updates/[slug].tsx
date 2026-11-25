import { useIsRestoring, useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text } from 'react-native';
import { EnrichedMarkdownText } from 'react-native-enriched-markdown';

import { changelog } from '@/appwrite/urls';
import { Button } from '@/components/button';
import { fonts, radius, space } from '@/theme/tokens';
import { useLayout } from '@/theme/use-layout';
import { usePalette } from '@/theme/use-palette';
import { formatUpdateDate, updatesQuery } from '@/updates/api';
import { MissingUpdate } from '@/updates/missing-update';

export default function UpdateDetail() {
  const palette = usePalette();
  const layout = useLayout();
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const updates = useQuery(updatesQuery);
  const update = updates.data?.find((entry) => entry.slug === slug);
  const restoring = useIsRestoring();
  // A push can name an entry newer than the list on hand: a push that launches the app invalidates the list before
  // the stored copy is restored over it. So a missing entry is fetched for once before it's called missing.
  const requested = useRef<string | null>(null);
  const [checked, setChecked] = useState<string | null>(null);
  const refetch = updates.refetch;

  useEffect(() => {
    if (!restoring && update === undefined && requested.current !== slug) {
      requested.current = slug;
      void refetch().then(() => setChecked(slug));
    }
  }, [restoring, update, slug, refetch]);

  if (update === undefined) {
    return (
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        style={{ backgroundColor: palette.background.default }}
        contentContainerStyle={layout.reading}>
        <MissingUpdate
          state={
            restoring || updates.isFetching || checked !== slug ? 'loading' : updates.isError ? 'failed' : 'missing'
          }
          onRetry={() => void refetch()}
          onRead={() => WebBrowser.openBrowserAsync(`${changelog}/entry/${encodeURIComponent(slug)}`)}
        />
      </ScrollView>
    );
  }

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
      <EnrichedMarkdownText
        markdown={update.body}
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
      <Button
        title="Read on appwrite.io"
        icon={{ ios: 'safari', android: 'open_in_new' }}
        onPress={() => WebBrowser.openBrowserAsync(update.url)}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: space.l,
    gap: space.m,
    paddingBottom: space.xxl,
  },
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
