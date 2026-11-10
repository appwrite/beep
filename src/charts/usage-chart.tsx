import * as Haptics from 'expo-haptics';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  FadeInDown,
  FadeOut,
  useAnimatedReaction,
  useAnimatedStyle,
  useDerivedValue,
  useReducedMotion,
} from 'react-native-reanimated';
import { Canvas, Circle, Group, Skia, useFont } from 'react-native-skia';
import { Area, CartesianChart, Line, useChartPressState } from 'victory-native';
import { scheduleOnRN } from 'react-native-worklets';

import { useHandoff } from '@/charts/handoff';
import { Heartbeat } from '@/charts/heartbeat';
import { Label } from '@/components/label';
import type { Point } from '@/usage/series';
import { fonts, radius, space } from '@/theme/tokens';
import { usePalette } from '@/theme/use-palette';

const axisFont = require('@/assets/fonts/SourceCodePro-Regular.ttf');

const toggleHeight = 44;

/**
 * The axis font is monospaced, so labels padded to one length take the same gutter whatever their numbers,
 * and switching ranges doesn't resize the plot. Longer labels, such as alert history's units, widen it.
 */
const gutter = 7;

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
  /** Holds the chart's space with a heartbeat in it, until the points arrive. */
  loading?: boolean;
  /** What to say when there are too few points for a line. */
  empty?: string;
  /** Where the table starts in the chart's parent once it opens, so a screen can scroll it into view. */
  onTable?: (offset: number) => void;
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
export function UsageChart({
  points,
  format,
  onSelect,
  height = 220,
  compact = false,
  loading = false,
  empty = 'Not enough data yet.',
  onTable,
}: Props) {
  const palette = usePalette();
  const reduced = useReducedMotion();
  const font = useFont(axisFont, 11);
  const { state, isActive } = useChartPressState({ x: 0, y: { value: 0 } });
  // Null follows the newest point, so a chart whose points arrive after it mounts still speaks the latest one.
  const [spoken, setSpoken] = useState<number | null>(null);
  const [table, setTable] = useState(false);
  const offset = useRef(0);
  const [width, setWidth] = useState(0);
  // The heartbeat holds the chart's space, then the plot sweeps in over it from the left as it fades.
  const { settled, sweep } = useHandoff(loading);
  const clip = useDerivedValue(() => Skia.XYWHRect(0, 0, width * sweep.value, height));
  const fade = useDerivedValue(() => 1 - sweep.value);
  const axes = useAnimatedStyle(() => ({ opacity: Math.min(sweep.value * 2.5, 1) }));
  const total = compact ? height : height + space.s + toggleHeight;
  const beat = Math.min(height, 96);

  const span = points.length > 1 ? points[points.length - 1].time - points[0].time : 0;
  const step = points.length > 1 ? points[1].time - points[0].time : 0;
  const top = Math.max(...points.map((point) => point.value), 1);
  const last = Math.max(points.length - 1, 0);
  const position = spoken === null ? last : Math.min(spoken, last);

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

  return (
    <View
      style={styles.block}
      onLayout={(event) => {
        offset.current = event.nativeEvent.layout.y;
        setWidth(event.nativeEvent.layout.width);
      }}>
      {points.length < 2 ? (
        <View style={[styles.none, { height: total }]}>
          {!loading && <Text style={[styles.noneLabel, { color: palette.foreground.tertiary }]}>{empty}</Text>}
        </View>
      ) : (
        <>
          <Animated.View
            accessible
            accessibilityRole="adjustable"
            accessibilityLabel="Usage chart"
            accessibilityHint="Swipe up or down to move between points."
            accessibilityValue={{
              text:
                selected === undefined
                  ? 'No data'
                  : `${formatPointTime(points, selected.time)}: ${format(selected.value)}`,
            }}
            accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
            onAccessibilityAction={({ nativeEvent }) => adjust(nativeEvent.actionName === 'increment' ? 1 : -1)}
            style={[{ height }, !settled && axes]}>
            {/* Without its font the chart draws no axes, and its plot jumps when they appear. */}
            {font !== null && (
              <CartesianChart
                data={points}
                xKey="time"
                yKeys={['value']}
                domain={{ y: [0, top] }}
                domainPadding={{ top: 8 }}
                // Matches the labels' gutter on the left, so the plot sits in the middle of the screen.
                padding={{ right: font.getTextWidth(format(top).padStart(gutter)) + 4 }}
                chartPressState={state}
                chartPressConfig={{ pan: { activateAfterLongPress: 120 } }}
                xAxis={{
                  font,
                  tickCount: 4,
                  labelColor: palette.chart.label,
                  lineWidth: 0,
                  // Daily buckets read as dates however few there are; hourly ones too once they run past two days.
                  formatXLabel: (time) =>
                    step >= 86_400_000 || span > 2 * 86_400_000
                      ? daily.format(Number(time))
                      : hourly.format(Number(time)),
                }}
                yAxis={[
                  {
                    font,
                    tickCount: 3,
                    labelColor: palette.chart.label,
                    lineColor: palette.chart.grid,
                    formatYLabel: (value) => format(Number(value)).padStart(gutter),
                  },
                ]}>
                {({ points: plotted, chartBounds }) => (
                  <>
                    <Group clip={clip}>
                      <Area
                        points={plotted.value}
                        y0={chartBounds.bottom}
                        color={palette.chart.fill}
                        curveType="monotoneX"
                      />
                      <Line points={plotted.value} color={palette.chart.line} strokeWidth={2} curveType="monotoneX" />
                    </Group>
                    {isActive && (
                      <Circle cx={state.x.position} cy={state.y.value.position} r={5} color={palette.chart.line} />
                    )}
                  </>
                )}
              </CartesianChart>
            )}
          </Animated.View>
          {!compact && (
            <Pressable accessibilityRole="button" onPress={() => setTable(!table)} style={styles.toggle}>
              <Text style={[styles.toggleLabel, { color: palette.foreground.secondary }]}>
                {table ? 'Hide table' : 'View as table'}
              </Text>
            </Pressable>
          )}
          {table && (
            <Animated.View
              // With animations off, Reanimated can leave an entering view at its first frame, invisible.
              entering={reduced ? undefined : FadeInDown.duration(240)}
              exiting={reduced ? undefined : FadeOut.duration(120)}
              onLayout={(event) => {
                const start = offset.current + event.nativeEvent.layout.y;
                // Android runs a scroll command ahead of views still waiting to mount, so one sent now can
                // run before the table exists and stop short. A frame later the table is there.
                requestAnimationFrame(() => onTable?.(start));
              }}
              style={[
                styles.table,
                { backgroundColor: palette.background.primary, borderColor: palette.border.neutral },
              ]}>
              <View style={[styles.row, styles.head, { borderColor: palette.border.neutral }]}>
                <Label>{step >= 86_400_000 ? 'Day' : 'Hour'}</Label>
                <Label>Newest first</Label>
              </View>
              {[...points].reverse().map((point, index) => (
                <View
                  key={point.time}
                  style={[styles.row, index > 0 && styles.divided, { borderColor: palette.border.neutral }]}
                  accessible>
                  <Text style={[styles.time, { color: palette.foreground.secondary }]}>
                    {formatPointTime(points, point.time)}
                  </Text>
                  <View style={styles.bar}>
                    <View
                      style={{
                        width: `${(point.value / top) * 100}%`,
                        height: 6,
                        borderRadius: 3,
                        backgroundColor: palette.chart.line,
                      }}
                    />
                  </View>
                  <Text style={[styles.value, { color: palette.foreground.primary }]}>{format(point.value)}</Text>
                </View>
              ))}
            </Animated.View>
          )}
        </>
      )}
      {!settled && width > 0 && (
        <Canvas pointerEvents="none" style={[styles.heartbeat, { top: (total - beat) / 2, width, height: beat }]}>
          <Group clip={clip} invertClip>
            <Heartbeat width={width} height={beat} opacity={fade} />
          </Group>
        </Canvas>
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
  heartbeat: {
    position: 'absolute',
    left: 0,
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
    borderRadius: radius.l,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  head: {
    justifyContent: 'space-between',
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.m,
    paddingHorizontal: space.l,
    paddingVertical: space.m,
  },
  divided: {
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  time: {
    width: 92,
    fontSize: 15,
  },
  bar: {
    flex: 1,
  },
  value: {
    minWidth: 72,
    textAlign: 'right',
    fontFamily: fonts.mono,
    fontSize: 14,
  },
});
