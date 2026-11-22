import * as Haptics from 'expo-haptics';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, {
  FadeInDown,
  FadeOut,
  type SharedValue,
  useAnimatedReaction,
  useAnimatedStyle,
  useDerivedValue,
  useReducedMotion,
} from 'react-native-reanimated';
import {
  Canvas,
  Circle,
  DashPathEffect,
  Group,
  Line as Rule,
  Skia,
  Text as Caption,
  useFont,
  vec,
} from 'react-native-skia';
import { CartesianChart, type CurveType, Line, useChartPressState } from 'victory-native';
import { scheduleOnRN } from 'react-native-worklets';

import { useHandoff } from '@/charts/handoff';
import { Heartbeat } from '@/charts/heartbeat';
import { textWidth } from '@/charts/measure';
import { Label } from '@/components/label';
import type { Point } from '@/usage/series';
import { space } from '@/theme/tokens';
import { usePalette } from '@/theme/use-palette';

const axisFont = require('@/assets/fonts/AeonikPro-Regular.ttf');

const toggleHeight = 44;

/**
 * Rounded like the console's charts, but monotone: the line bends through every point without passing above
 * or below them, so a spike next to a quiet hour never draws usage under zero.
 */
export const curve: CurveType = 'monotoneX';

/** Room under the plot for the first and last dates. */
const dates = 24;

/** Between the plot's right edge and the values of its gridlines. */
const gap = space.s;

/** Glyphs such as K draw a little past their advance, so right-aligned values stop short of the canvas's edge. */
const overhang = 2;

/** A chart is about half as tall as it is wide, between these heights. */
const shape = { ratio: 0.5, min: 150, max: 260 };

/** The page's and a card's padding on both sides, to estimate a chart's width before it has measured itself. */
const inset = 2 * (space.l + space.xl);

const hourly = new Intl.DateTimeFormat('en', { hour: 'numeric' });
const daily = new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric' });
const detailed = new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

type Props = {
  points: Point[];
  /** The period before, on the same times as `points`, drawn dashed behind them. */
  comparison?: Point[];
  format: (value: number) => string;
  /** The value under the finger, or null when nothing is held. */
  onSelect: (point: Point | null) => void;
  /** A fixed height. Without one, the chart takes its height from its width. */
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
 * The round number the top gridline sits on: the first of 1, 1.5, 2, 3, 4, 5, 6 or 8 times a power of ten at or
 * above the peak.
 */
export function ceiling(peak: number): number {
  if (peak <= 0) {
    return 1;
  }
  const power = 10 ** Math.floor(Math.log10(peak));
  return ([1, 1.5, 2, 3, 4, 5, 6, 8].find((multiple) => multiple * power >= peak) ?? 10) * power;
}

/**
 * A line chart to hold and scrub, with a tick of haptics per point. A long press starts the scrub so the
 * page still scrolls under a quick swipe. For VoiceOver and TalkBack it's an adjustable element, and the
 * same numbers are available as a table.
 */
export function UsageChart({
  points,
  comparison,
  format,
  onSelect,
  height: fixed,
  compact = false,
  loading = false,
  empty = 'Not enough data yet.',
  onTable,
}: Props) {
  const palette = usePalette();
  const reduced = useReducedMotion();
  const font = useFont(axisFont, 12);
  const { state, isActive } = useChartPressState({ x: 0, y: { value: 0, previous: 0 } });
  // Null follows the newest point, so a chart whose points arrive after it mounts still speaks the latest one.
  const [spoken, setSpoken] = useState<number | null>(null);
  const [table, setTable] = useState(false);
  const offset = useRef(0);
  const [width, setWidth] = useState(0);
  // Until the chart has measured itself, the window stands in for its width, so it opens at the height it keeps.
  const window = useWindowDimensions();
  const height =
    fixed ??
    Math.round(Math.min(Math.max((width > 0 ? width : window.width - inset) * shape.ratio, shape.min), shape.max));
  // The heartbeat holds the chart's space, then the plot sweeps in over it from the left as it fades.
  const { settled, sweep } = useHandoff(loading);
  const clip = useDerivedValue(() => Skia.XYWHRect(0, 0, width * sweep.value, height));
  const fade = useDerivedValue(() => 1 - sweep.value);
  const axes = useAnimatedStyle(() => ({ opacity: Math.min(sweep.value * 2.5, 1) }));
  const total = compact ? height : height + space.s + toggleHeight;
  const beat = Math.min(height, 96);

  const span = points.length > 1 ? points[points.length - 1].time - points[0].time : 0;
  const step = points.length > 1 ? points[1].time - points[0].time : 0;
  const compared = comparison !== undefined && comparison.length > 1;
  const rows = useMemo(() => {
    const before = new Map((comparison ?? []).map((point) => [point.time, point.value]));
    return points.map((point) => ({ time: point.time, value: point.value, previous: before.get(point.time) ?? null }));
  }, [points, comparison]);
  const peak = Math.max(...points.map((point) => point.value), 1);
  const top = ceiling(Math.max(peak, ...(compared ? comparison.map((point) => point.value) : [])));
  const ticks = [0, top / 2, top];
  const gutter = font === null ? 0 : Math.max(...ticks.map((tick) => textWidth(font, format(tick))));
  const last = Math.max(points.length - 1, 0);
  const position = spoken === null ? last : Math.min(spoken, last);
  // Daily buckets read as dates however few there are; hourly ones too once they run past two days. The label
  // font has no narrow space, which Intl puts before AM and PM.
  const date = (time: number) =>
    (step >= 86_400_000 || span > 2 * 86_400_000 ? daily : hourly).format(time).replaceAll('\u202f', ' ');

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
                data={rows}
                xKey="time"
                yKeys={['value', 'previous']}
                domain={{ y: [0, top] }}
                // Half a label above the top gridline, the gutter for the values, and the dates below.
                padding={{ top: 8, right: gutter + gap, bottom: dates }}
                chartPressState={state}
                chartPressConfig={{ pan: { activateAfterLongPress: 120 } }}
                renderOutside={({ chartBounds, yScale }) => (
                  <>
                    {ticks.map((tick) => (
                      <Group key={tick}>
                        <Rule
                          p1={vec(chartBounds.left, yScale(tick))}
                          p2={vec(chartBounds.right, yScale(tick))}
                          color={palette.chart.grid}
                          strokeWidth={StyleSheet.hairlineWidth * 2}
                        />
                        {/* Right-aligned, so the values end where the card's padding starts. */}
                        <Caption
                          x={chartBounds.right + gap + gutter - textWidth(font, format(tick)) - overhang}
                          y={yScale(tick) + font.getSize() * 0.35}
                          text={format(tick)}
                          font={font}
                          color={palette.chart.label}
                        />
                      </Group>
                    ))}
                    <Caption
                      x={chartBounds.left}
                      y={chartBounds.bottom + dates - 6}
                      text={date(points[0].time)}
                      font={font}
                      color={palette.chart.label}
                    />
                    <Caption
                      x={chartBounds.right - textWidth(font, date(points[last].time))}
                      y={chartBounds.bottom + dates - 6}
                      text={date(points[last].time)}
                      font={font}
                      color={palette.chart.label}
                    />
                    {isActive && (
                      <Cursor
                        x={state.x.position}
                        y={state.y.value.position}
                        top={chartBounds.top}
                        bottom={chartBounds.bottom}
                      />
                    )}
                  </>
                )}>
                {({ points: plotted }) => (
                  <Group clip={clip}>
                    {compared && (
                      <Line
                        points={plotted.previous}
                        curveType={curve}
                        color={palette.chart.comparison}
                        strokeWidth={1.5}>
                        <DashPathEffect intervals={[4, 4]} />
                      </Line>
                    )}
                    <Line
                      points={plotted.value}
                      curveType={curve}
                      color={palette.chart.line}
                      strokeWidth={2}
                      strokeJoin="round"
                      strokeCap="round"
                    />
                  </Group>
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
              // Opens inside the chart's card, so its rows need no surface of their own.
              style={styles.table}>
              <View style={[styles.row, styles.head, { borderColor: palette.border.neutral }]}>
                <Label>{step >= 86_400_000 ? 'Day' : 'Hour'}</Label>
                <Label>Newest first</Label>
              </View>
              {[...points].reverse().map((point, index) => (
                <View
                  key={point.time}
                  style={[styles.row, index > 0 && styles.divided, { borderColor: palette.border.neutral }]}
                  accessible>
                  <Text style={[styles.time, { color: palette.foreground.secondary }]} numberOfLines={1}>
                    {formatPointTime(points, point.time)}
                  </Text>
                  <View style={[styles.bar, { backgroundColor: palette.surface.raised }]}>
                    <View
                      style={{
                        width: `${(point.value / peak) * 100}%`,
                        height: 4,
                        borderRadius: 2,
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

/** The rule and the point under the finger, with a halo that reads on a card or on the page. */
function Cursor({
  x,
  y,
  top,
  bottom,
}: {
  x: SharedValue<number>;
  y: SharedValue<number>;
  top: number;
  bottom: number;
}) {
  const palette = usePalette();
  const from = useDerivedValue(() => vec(x.value, top));
  const to = useDerivedValue(() => vec(x.value, bottom));
  return (
    <>
      <Rule p1={from} p2={to} color={palette.chart.cursor} strokeWidth={1} />
      <Circle cx={x} cy={y} r={9} color={palette.chart.line} opacity={0.2} />
      <Circle cx={x} cy={y} r={4.5} color={palette.chart.line} />
    </>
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
    fontSize: 15,
    fontWeight: '500',
  },
  table: {
    marginTop: -space.s,
  },
  head: {
    justifyContent: 'space-between',
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.m,
    paddingVertical: space.m,
  },
  divided: {
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  time: {
    width: 132,
    fontSize: 15,
  },
  bar: {
    flex: 1,
    height: 4,
    borderRadius: 2,
    overflow: 'hidden',
  },
  value: {
    minWidth: 64,
    textAlign: 'right',
    fontSize: 15,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
  },
});
