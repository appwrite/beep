import { useQuery } from '@tanstack/react-query';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { ScrollView, type ScrollViewInstance, StyleSheet, Text, View } from 'react-native';

import { formatPointTime, UsageChart } from '@/charts/usage-chart';
import { Label } from '@/components/label';
import { useOrganization } from '@/organizations/context';
import { fonts, space } from '@/theme/tokens';
import { useLayout } from '@/theme/use-layout';
import { usePalette } from '@/theme/use-palette';
import { bytes, compact } from '@/usage/format';
import { organizationUsageQuery } from '@/usage/queries';
import type { Point } from '@/usage/series';

/** One organization metric over the current cycle. */
export default function UsageDetail() {
  const palette = usePalette();
  const layout = useLayout();
  const { metric: id } = useLocalSearchParams<{ metric: string }>();
  const { organization } = useOrganization();
  const usage = useQuery(organizationUsageQuery(organization?.$id ?? null));
  const [selected, setSelected] = useState<Point | null>(null);
  const scroll = useRef<ScrollViewInstance>(null);

  const metric = usage.data?.metrics.find((entry) => entry.id === id);
  if (metric === undefined) {
    return <View style={{ flex: 1, backgroundColor: palette.background.default }} />;
  }
  const format = metric.unit === 'bytes' ? bytes : compact;

  return (
    <ScrollView
      ref={scroll}
      contentInsetAdjustmentBehavior="automatic"
      style={{ backgroundColor: palette.background.default }}
      contentContainerStyle={[styles.content, layout.reading]}>
      <Stack.Title>{metric.label}</Stack.Title>
      <View style={styles.hero}>
        <Label>{selected === null ? 'This cycle' : formatPointTime(metric.points, selected.time)}</Label>
        <Text style={[styles.value, { color: palette.foreground.primary }]}>
          {format(selected?.value ?? metric.total)}
        </Text>
      </View>
      <UsageChart
        points={metric.points}
        format={format}
        onSelect={setSelected}
        empty={
          metric.points.length === 1 ? 'This billing cycle started today. The chart fills in tomorrow.' : undefined
        }
        onTable={(offset) => scroll.current?.scrollTo({ y: offset - space.l, animated: true })}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: space.l,
    gap: space.l,
  },
  hero: {
    gap: space.xs,
  },
  value: {
    fontFamily: fonts.brand,
    fontWeight: '500',
    fontSize: 44,
    letterSpacing: -1,
  },
});
