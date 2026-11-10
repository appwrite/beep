import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { BreakdownRow as Row } from '@/analytics/api';
import type { BreakdownTab } from '@/analytics/model';
import { Label } from '@/components/label';
import { fonts, radius, space } from '@/theme/tokens';
import { usePalette } from '@/theme/use-palette';

/** The figure a tab ranks by: events for event names, visitors otherwise. */
export function figureOf(row: Row, tab: Pick<BreakdownTab, 'column'>): number {
  return tab.column === 'Visitors' ? row.visitors : row.events;
}

/** What the rows are and what they count, over the list. */
export function BreakdownHead({ heading, column }: { heading: string; column: string }) {
  const palette = usePalette();
  return (
    <View style={[styles.head, { borderColor: palette.border.neutral }]}>
      <Label>{heading}</Label>
      <Label>{column}</Label>
    </View>
  );
}

type Props = {
  label: string;
  /** Formatted, with its unit in `spoken`. */
  value: string;
  /** Against the top row, which fills the bar. */
  fraction: number;
  /** Its part of every row listed, where the figures add up. */
  share?: string;
  spoken: string;
  divided: boolean;
};

/** One ranked value: its name, kept to a line by cutting the middle so a long path keeps both ends, and a bar under it. */
export function BreakdownRow({ label, value, fraction, share, spoken, divided }: Props) {
  const palette = usePalette();
  return (
    <View
      accessible
      accessibilityLabel={spoken}
      style={[styles.row, divided && styles.divided, { borderColor: palette.border.neutral }]}>
      <View style={styles.line}>
        <Text style={[styles.label, { color: palette.foreground.primary }]} numberOfLines={1} ellipsizeMode="middle">
          {label}
        </Text>
        {share !== undefined && <Text style={[styles.share, { color: palette.foreground.tertiary }]}>{share}</Text>}
        <Text style={[styles.value, { color: palette.foreground.primary }]}>{value}</Text>
      </View>
      <View style={[styles.track, { backgroundColor: palette.background.neutralWeak }]}>
        <View style={[styles.bar, { width: `${fraction * 100}%`, backgroundColor: palette.chart.line }]} />
      </View>
    </View>
  );
}

/** A row's height with nothing in it, for holding a list's place while it loads. */
export function BlankRow({ divided }: { divided: boolean }) {
  const palette = usePalette();
  return (
    <View style={[styles.row, divided && styles.divided, { borderColor: palette.border.neutral }]}>
      <Text style={styles.label}> </Text>
      <View style={styles.track} />
    </View>
  );
}

/** A line in place of rows: nothing in the range, or why the list couldn't load. */
export function BreakdownNote({ text }: { text: string }) {
  const palette = usePalette();
  return (
    <View style={styles.row}>
      <Text style={[styles.note, { color: palette.foreground.tertiary }]}>{text}</Text>
    </View>
  );
}

export function SeeAll({ label, onPress }: { label: string; onPress: () => void }) {
  const palette = usePalette();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        styles.divided,
        { borderColor: palette.border.neutral },
        pressed && { backgroundColor: palette.overlay.pressed },
      ]}>
      <Text style={[styles.more, { color: palette.foreground.secondary }]}>See all</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  head: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: space.l,
    paddingVertical: space.m,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  row: {
    gap: space.xs,
    paddingHorizontal: space.l,
    paddingVertical: space.m,
  },
  divided: {
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  line: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.m,
  },
  label: {
    flex: 1,
    fontSize: 15,
  },
  share: {
    fontFamily: fonts.mono,
    fontSize: 13,
  },
  value: {
    minWidth: 56,
    textAlign: 'right',
    fontFamily: fonts.mono,
    fontSize: 14,
  },
  track: {
    height: 4,
    borderRadius: radius.xs,
    overflow: 'hidden',
  },
  bar: {
    height: 4,
  },
  note: {
    fontSize: 14,
  },
  more: {
    fontSize: 15,
    fontWeight: '500',
  },
});
