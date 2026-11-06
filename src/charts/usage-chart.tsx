import * as Haptics from 'expo-haptics';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useAnimatedReaction } from 'react-native-reanimated';
import { Circle, useFont } from 'react-native-skia';
import { Area, CartesianChart, Line, useChartPressState } from 'victory-native';
import { scheduleOnRN } from 'react-native-worklets';

import { Label } from '@/components/label';
import type { Point } from '@/usage/series';
import { fonts, space } from '@/theme/tokens';
import { usePalette } from '@/theme/use-palette';

const axisFont = require('@/assets/fonts/SourceCodePro-Regular.ttf');

const toggleHeight = 44;

const hourly = new Intl.DateTimeFormat('en', { hour: 'numeric' });
const daily = new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric' });
const detailed = new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

type Props = {
  points: Point[];
  format: (value: number) => string;
  /** The value under the finger, or null when nothing is held. */
  onSelect: (point: Point | null) => void;
  height?: number;
  /** Leaves out the table, where the same numbers are a tap away on the detail screen. */
  compact?: boolean;
  /** Holds the chart's space with nothing in it, until the points arrive. */
  loading?: boolean;
};

/** `Nov 5` for daily buckets, `Nov 5, 2:00 PM` for hourly ones. */
export function formatPointTime(points: Point[], time: number): string {
  const step = points.length > 1 ? points[1].time - points[0].time : 0;
  return step >= 86_400_000 ? daily.format(time) : detailed.format(time);
}

/**
 * A line chart to hold and scrub, with a tick of haptics per point. A long press starts the scrub so the
 * page still scrolls under a quick swipe. For VoiceOver and TalkBack it's an adjustable element, and the
 * same numbers are available as a table.
 */
export function UsageChart({ points, format, onSelect, height = 220, compact = false, loading = false }: Props) {
  const palette = usePalette();
  const font = useFont(axisFont, 11);
  const { state, isActive } = useChartPressState({ x: 0, y: { value: 0 } });
  const [spoken, setSpoken] = useState(points.length - 1);
  const [table, setTable] = useState(false);

  const span = points.length > 1 ? points[points.length - 1].time - points[0].time : 0;
  const top = Math.max(...points.map((point) => point.value), 1);
  const last = Math.max(points.length - 1, 0);
  const position = Math.min(spoken, last);

  function scrub(index: number) {
    const point = points[index];
    if (point !== undefined) {
      Haptics.selectionAsync();
      onSelect(point);
    }
  }

  useAnimatedReaction(
    () => (state.isActive.value ? state.matchedIndex.value : -1),
    (index, previous) => {
      if (index !== previous && index >= 0) {
        scheduleOnRN(scrub, index);
      }
    },
  );

  useEffect(() => {
    if (!isActive) {
      onSelect(null);
    }
    // Only the end of a scrub clears the selection.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isActive]);

  function adjust(by: number) {
    const next = Math.min(Math.max(position + by, 0), last);
    setSpoken(next);
    onSelect(points[next] ?? null);
  }

  const selected = points[position];

  if (points.length < 2) {
    return (
      <View style={[styles.none, { height: compact ? height : height + space.s + toggleHeight }]}>
        {!loading && (
          <Text style={[styles.noneLabel, { color: palette.foreground.tertiary }]}>Not enough data yet.</Text>
        )}
      </View>
    );
  }

  return (
    <View style={styles.block}>
      <View
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel="Usage chart"
        accessibilityHint="Swipe up or down to move between points."
        accessibilityValue={{
          text:
            selected === undefined ? 'No data' : `${formatPointTime(points, selected.time)}: ${format(selected.value)}`,
        }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={({ nativeEvent }) => adjust(nativeEvent.actionName === 'increment' ? 1 : -1)}
        style={{ height }}>
        {/* Without its font the chart draws no axes, and its plot jumps when they appear. */}
        {font !== null && (
          <CartesianChart
            data={points}
            xKey="time"
            yKeys={['value']}
            domain={{ y: [0, top] }}
            domainPadding={{ top: 8 }}
            chartPressState={state}
            chartPressConfig={{ pan: { activateAfterLongPress: 120 } }}
            xAxis={{
              font,
              tickCount: 4,
              labelColor: palette.chart.label,
              lineWidth: 0,
              formatXLabel: (time) =>
                span > 2 * 86_400_000 ? daily.format(Number(time)) : hourly.format(Number(time)),
            }}
            yAxis={[
              {
                font,
                tickCount: 3,
                labelColor: palette.chart.label,
                lineColor: palette.chart.grid,
                formatYLabel: (value) => format(Number(value)),
              },
            ]}>
            {({ points: plotted, chartBounds }) => (
              <>
                <Area points={plotted.value} y0={chartBounds.bottom} color={palette.chart.fill} curveType="monotoneX" />
                <Line points={plotted.value} color={palette.chart.line} strokeWidth={2} curveType="monotoneX" />
                {isActive && (
                  <Circle cx={state.x.position} cy={state.y.value.position} r={5} color={palette.chart.line} />
                )}
              </>
            )}
          </CartesianChart>
        )}
      </View>
      {!compact && (
        <Pressable accessibilityRole="button" onPress={() => setTable(!table)} style={styles.toggle}>
          <Text style={[styles.toggleLabel, { color: palette.foreground.secondary }]}>
            {table ? 'Hide table' : 'View as table'}
          </Text>
        </Pressable>
      )}
      {table && (
        <View style={styles.table}>
          <Label>Newest first</Label>
          {[...points].reverse().map((point) => (
            <View key={point.time} style={styles.row} accessible>
              <Text style={[styles.cell, { color: palette.foreground.secondary }]}>
                {formatPointTime(points, point.time)}
              </Text>
              <Text style={[styles.cell, styles.number, { color: palette.foreground.primary }]}>
                {format(point.value)}
              </Text>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  block: {
    gap: space.s,
  },
  none: {
    justifyContent: 'center',
  },
  noneLabel: {
    fontSize: 14,
    textAlign: 'center',
  },
  toggle: {
    alignSelf: 'flex-end',
    minHeight: toggleHeight,
    justifyContent: 'center',
  },
  toggleLabel: {
    fontSize: 14,
    fontWeight: '500',
  },
  table: {
    gap: space.xs,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 2,
  },
  cell: {
    fontSize: 14,
  },
  number: {
    fontFamily: fonts.mono,
  },
});
