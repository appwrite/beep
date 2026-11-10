import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { formatPointTime, UsageChart } from '@/charts/usage-chart';
import { Card } from '@/components/card';
import { Label } from '@/components/label';
import { fonts, space } from '@/theme/tokens';
import { usePalette } from '@/theme/use-palette';
import { formatUnit } from '@/usage/format';
import type { OrganizationMetric } from '@/usage/organization';
import type { Point } from '@/usage/series';

/** One metric's chart on a card, for screens with room to show it without a tap. */
export function TrendCard({ metric, height }: { metric?: OrganizationMetric; height: number }) {
  const palette = usePalette();
  const [selected, setSelected] = useState<Point | null>(null);
  const format = (value: number) => (metric === undefined ? '' : formatUnit(metric.unit, value));
  return (
    <Card style={styles.card}>
      <Label>
        {metric?.label ?? 'Bandwidth'} ·{' '}
        {selected === null ? 'this cycle' : formatPointTime(metric?.points ?? [], selected.time)}
      </Label>
      <Text style={[styles.value, { color: palette.foreground.primary }]}>
        {metric === undefined ? ' ' : format(selected?.value ?? metric.total)}
      </Text>
      <View style={styles.gap} />
      <UsageChart
        points={metric?.points ?? []}
        format={format}
        onSelect={setSelected}
        height={height}
        compact
        loading={metric === undefined}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    padding: space.xl,
  },
  value: {
    fontFamily: fonts.brand,
    fontWeight: '500',
    fontSize: 36,
    letterSpacing: -0.8,
  },
  gap: {
    height: space.s,
  },
});
