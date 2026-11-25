import { useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { ScrollView, StyleSheet, Text } from 'react-native';
import { EnrichedMarkdownText } from 'react-native-enriched-markdown';

import { changelog } from '@/appwrite/urls';
import { Button } from '@/components/button';
import { fonts, radius, space } from '@/theme/tokens';
import { useLayout } from '@/theme/use-layout';
import { usePalette } from '@/theme/use-palette';
import { formatUpdateDate, updatesQuery } from '@/updates/api';

export default function UpdateDetail() {
  const palette = usePalette();
  const layout = useLayout();
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const updates = useQuery(updatesQuery);
  const update = updates.data?.find((entry) => entry.slug === slug);

  if (update === undefined) {
    return (
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        style={{ backgroundColor: palette.background.default }}
        contentContainerStyle={[styles.content, layout.reading]}>
        <Text style={{ color: palette.foreground.secondary }}>
          {updates.isFetching
            ? 'Loading update…'
            : updates.isError
              ? 'Couldn’t load this update.'
              : 'This update is no longer in the latest changelog.'}
        </Text>
        {!updates.isFetching && (
          <>
            <Button title="Try again" onPress={() => void updates.refetch()} />
            <Button
              title="Read on appwrite.io"
              variant="secondary"
              onPress={() => WebBrowser.openBrowserAsync(`${changelog}/entry/${encodeURIComponent(slug)}`)}
            />
          </>
        )}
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
