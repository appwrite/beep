import { Pressable, ScrollView, StyleSheet, Text } from 'react-native';

import { Label } from '@/components/label';
import { fonts, radius, space } from '@/theme/tokens';
import { useLayout } from '@/theme/use-layout';
import { usePalette } from '@/theme/use-palette';

export type RailMetric<Id extends string> = {
  id: Id;
  label: string;
  /** Formatted, or undefined until it loads. */
  value?: string;
};

type Props<Id extends string> = {
  metrics: RailMetric<Id>[];
  selected: Id;
  onSelect: (id: Id) => void;
  /** Shows a dash for values that won't arrive, rather than holding their space. */
  failed: boolean;
};

/**
 * The metrics a screen charts, each with its total, picking the one the chart draws. It runs edge to edge on
 * a phone, so it expects the screen's `space.l` padding, and spreads across the width on a wide screen.
 */
export function MetricRail<Id extends string>({ metrics, selected, onSelect, failed }: Props<Id>) {
  const palette = usePalette();
  const layout = useLayout();
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={[styles.metrics, layout.wide && styles.metricsWide]}
      style={styles.rail}>
      {metrics.map((entry) => {
        const active = entry.id === selected;
        return (
          <Pressable
            key={entry.id}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            accessibilityLabel={`${entry.label}${entry.value === undefined ? '' : `: ${entry.value}`}`}
            onPress={() => onSelect(entry.id)}
            style={[
              styles.metric,
              layout.wide && styles.metricWide,
              {
                backgroundColor: palette.background.primary,
                borderColor: active ? palette.chart.line : palette.border.neutral,
              },
            ]}>
            <Label>{entry.label}</Label>
            <Text style={[styles.value, { color: palette.foreground.primary }]}>
              {entry.value !== undefined ? entry.value : failed ? '—' : ' '}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  rail: {
    marginHorizontal: -space.l,
    flexGrow: 0,
  },
  metrics: {
    gap: space.s,
    paddingHorizontal: space.l,
  },
  metricsWide: {
    flexGrow: 1,
  },
  metricWide: {
    flex: 1,
  },
  metric: {
    padding: space.m,
    gap: space.xxs,
    minWidth: 120,
    borderRadius: radius.m,
    borderCurve: 'continuous',
    borderWidth: 1,
  },
  value: {
    fontFamily: fonts.brand,
    fontWeight: '500',
    fontSize: 18,
  },
});
