import { SymbolView } from 'expo-symbols';
import regular from 'expo-symbols/androidWeights/regular';
import { type ReactNode, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { formatPointTime, UsageChart } from '@/charts/usage-chart';
import { Card } from '@/components/card';
import { Label } from '@/components/label';
import { fonts, space } from '@/theme/tokens';
import { usePalette } from '@/theme/use-palette';
import { formatUnit } from '@/usage/format';
import type { OrganizationMetric } from '@/usage/organization';
import type { Point } from '@/usage/series';

type Props = {
  metric?: OrganizationMetric;
  /** Opens the metric's own screen from the card's title. */
  onPress?: () => void;
  /** Tiles for the figures that go with the chart, nested under it. */
  children?: ReactNode;
};

/** One metric's chart on a card, with the cycle's other figures nested under it. */
export function TrendCard({ metric, onPress, children }: Props) {
  const palette = usePalette();
  const [selected, setSelected] = useState<Point | null>(null);
  const format = (value: number) => (metric === undefined ? '' : formatUnit(metric.unit, value));
  return (
    <Card style={styles.card}>
      <Pressable
        accessibilityRole={onPress === undefined ? undefined : 'button'}
        disabled={onPress === undefined}
        onPress={onPress}
        style={({ pressed }) => pressed && { opacity: 0.6 }}>
        <View style={styles.title}>
          <Label>
            {metric?.label ?? 'Bandwidth'} ·{' '}
            {selected === null ? 'this cycle' : formatPointTime(metric?.points ?? [], selected.time)}
          </Label>
          {onPress !== undefined && (
            <SymbolView
              name={{ ios: 'chevron.right', android: 'chevron_right' }}
              size={Platform.OS === 'android' ? 18 : 12}
              weight={{ ios: 'semibold', android: regular }}
              tintColor={palette.foreground.tertiary}
            />
          )}
        </View>
        <Text style={[styles.value, { color: palette.foreground.primary }]}>
          {metric === undefined ? ' ' : format(selected?.value ?? metric.total)}
        </Text>
      </Pressable>
      <UsageChart
        points={metric?.points ?? []}
        format={format}
        onSelect={setSelected}
        compact
        loading={metric === undefined}
      />
      {children}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: space.xl,
    gap: space.l,
  },
  title: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
  },
  value: {
    fontFamily: fonts.brand,
    fontWeight: '500',
    fontSize: 36,
    letterSpacing: -0.8,
    marginTop: space.xxs,
  },
});
