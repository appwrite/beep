import { StyleSheet, Text, View } from 'react-native';

import { Label } from '@/components/label';
import { fonts, space } from '@/theme/tokens';
import { usePalette } from '@/theme/use-palette';
import { describeChange, formatChange } from '@/usage/format';
import { type RangeId, ranges } from '@/usage/series';

type Props = {
  label: string;
  /** A blank holds the line until the figure loads. */
  value: string;
  /** Against the previous range of the same length, or null when there's nothing to compare with. */
  change: number | null | undefined;
  range: RangeId;
  /** A finger is on the chart, so the value is one point's and the change doesn't apply. */
  scrubbing: boolean;
};

/** The figure over a chart: what it is, its value, and how it moved since the range before. */
export function Hero({ label, value, change, range, scrubbing }: Props) {
  const palette = usePalette();
  return (
    <View style={styles.hero}>
      <Label>{label}</Label>
      <Text style={[styles.value, { color: palette.foreground.primary }]}>{value}</Text>
      {/* The line stays while scrubbing, so the chart doesn't move under the finger. */}
      <Text
        // Android keeps an old label when the prop goes away, so the blank line is a new element.
        key={change == null ? 'blank' : 'change'}
        accessibilityLabel={
          change == null ? undefined : `${describeChange(change)} from the previous ${ranges[range].label}`
        }
        style={[styles.change, { color: palette.foreground.secondary }]}>
        {!scrubbing && change != null ? `${formatChange(change)} vs previous ${ranges[range].label}` : ' '}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: {
    gap: space.xs,
  },
  value: {
    fontFamily: fonts.brand,
    fontWeight: '500',
    fontSize: 44,
    letterSpacing: -1,
  },
  change: {
    fontSize: 15,
  },
});
