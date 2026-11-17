import { type ReactNode, useEffect, useState } from 'react';
import { View } from 'react-native';
import {
  cancelAnimation,
  Easing,
  type SharedValue,
  useDerivedValue,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { Canvas, Group, Line, Rect, Skia, vec } from 'react-native-skia';

import type { Day } from '@/alerts/activity';
import { severities } from '@/alerts/severity';
import { useHandoff } from '@/charts/handoff';
import { usePalette } from '@/theme/use-palette';

/** Stand-in heights for an organization with no monitors, so the card shows what it would hold. */
const sample = [0, 0.3, 0, 0.6, 0, 0, 0.3, 1, 0, 0.3, 0, 0, 0.3, 0];

/** Stand-in heights while the days load: every day a bar, so the shimmer has something to run along. */
const loadingSample = [0.35, 0.55, 0.3, 0.7, 0.45, 0.25, 0.6, 0.9, 0.4, 0.5, 0.3, 0.65, 0.45, 0.75];

/** A day with nothing fired keeps a mark this tall on the baseline, so the days still read as days. */
const tick = 3;

/** The card-coloured seam between two severities in one bar, so neighbouring hues stay apart. */
const seam = 1.5;

/** How long a shimmer takes to run across the bars. */
const period = 1600;

/** The share of the reveal by which the last bar starts growing after the first. */
const stagger = 0.45;

type Props = {
  days: Day[];
  height?: number;
  /** Pulses stand-in bars until the days arrive, then grows the real ones out of the baseline. */
  loading?: boolean;
  /** Draws faded stand-in bars instead of `days`. */
  placeholder?: boolean;
};

/** One bar a day of alerts fired, stacked by severity: critical at the foot, then error, warning and info. */
export function Bars({ days, height = 96, loading = false, placeholder = false }: Props) {
  const palette = usePalette();
  const [width, setWidth] = useState(0);
  const { settled, sweep } = useHandoff(loading);
  const fade = useDerivedValue(() => 1 - sweep.value);

  const count = placeholder ? sample.length : days.length;
  const slot = count === 0 ? 0 : width / count;
  const bar = Math.min(slot * 0.7, 24);
  const top = Math.max(...days.map((day) => day.fired), 1);

  // A round top and a square foot, like the console's bars: the shape runs one radius under the baseline,
  // where the canvas ends.
  const shape = (x: number, tall: number) => {
    const radius = Math.min(bar / 2, tall);
    return Skia.RRectXY(Skia.XYWHRect(x, height - tall, bar, tall + radius), radius, radius);
  };

  const bars = Array.from({ length: count }, (_, index) => {
    const x = index * slot + (slot - bar) / 2;
    const share = placeholder ? sample[index] : days[index].fired / top;
    if (share === 0) {
      // Rises with the bars too, so no tick shows through the stand-ins while the days load.
      return (
        <Column key={index} index={index} count={count} height={height} sweep={sweep}>
          <Rect x={x} y={height - tick} width={bar} height={tick} color={palette.border.strong} />
        </Column>
      );
    }
    const tall = Math.max(share * height, tick * 2);
    if (placeholder) {
      return (
        <Group key={index} clip={shape(x, tall)}>
          <Rect x={x} y={height - tall} width={bar} height={tall} color={palette.surface.raised} />
        </Group>
      );
    }
    // Most urgent at the foot, so the reds line up along the baseline from day to day.
    const day = days[index];
    const present = severities.filter((level) => day.levels[level] > 0);
    let foot = height;
    const segments = present.map((level, order) => {
      const piece = (day.levels[level] / day.fired) * tall;
      foot -= piece;
      // Every piece but the top one gives up a seam to the piece above it, never more than half of itself, so a
      // rare level on a busy day still shows.
      const gap = order === present.length - 1 ? 0 : Math.min(seam, piece / 2);
      return (
        <Rect key={level} x={x} y={foot + gap} width={bar} height={piece - gap} color={palette.chart.severity[level]} />
      );
    });
    return (
      <Column key={index} index={index} count={count} height={height} sweep={sweep}>
        <Group clip={shape(x, tall)}>{segments}</Group>
      </Column>
    );
  });

  return (
    <View
      style={{ height }}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
      {width > 0 && (
        <Canvas style={{ width, height }}>
          <Line p1={vec(0, height - 0.5)} p2={vec(width, height - 0.5)} color={palette.chart.grid} strokeWidth={1} />
          {!settled && (
            <Group opacity={fade}>
              {loadingSample.map((share, index) => {
                const x = index * slot + (slot - bar) / 2;
                const tall = share * height;
                return (
                  <Shimmer key={index} index={index} count={loadingSample.length}>
                    <Group clip={shape(x, tall)}>
                      <Rect x={x} y={height - tall} width={bar} height={tall} color={palette.chart.skeleton} />
                    </Group>
                  </Shimmer>
                );
              })}
            </Group>
          )}
          {bars}
        </Canvas>
      )}
    </View>
  );
}

/**
 * Grows one day's bar out of the baseline as the handoff runs, a little after the day before it, so the days
 * rise left to right in place of the shimmer.
 */
function Column({
  index,
  count,
  height,
  sweep,
  children,
}: {
  index: number;
  count: number;
  height: number;
  sweep: SharedValue<number>;
  children: ReactNode;
}) {
  const transform = useDerivedValue(() => {
    const delay = count > 1 ? (index / (count - 1)) * stagger : 0;
    const local = Math.min(Math.max((sweep.value - delay) / (1 - stagger), 0), 1);
    return [{ scaleY: 1 - (1 - local) ** 3 }];
  });
  return (
    <Group transform={transform} origin={vec(0, height)}>
      {children}
    </Group>
  );
}

/**
 * A stand-in bar that brightens as a wave runs left to right across the row. The wave keeps time with the clock
 * rather than with its mount, so a chart that remounts mid-load doesn't restart it. Still under reduced motion.
 */
function Shimmer({ index, count, children }: { index: number; count: number; children: ReactNode }) {
  const reduced = useReducedMotion();
  const progress = useSharedValue(0);

  useEffect(() => {
    if (reduced) {
      return;
    }
    const phase = (Date.now() % period) / period;
    progress.value = phase;
    progress.value = withSequence(
      withTiming(1, { duration: (1 - phase) * period, easing: Easing.linear }),
      withRepeat(
        withSequence(withTiming(0, { duration: 0 }), withTiming(1, { duration: period, easing: Easing.linear })),
        -1,
      ),
    );
    return () => cancelAnimation(progress);
  }, [progress, reduced]);

  const opacity = useDerivedValue(() => {
    if (reduced) {
      return 0.7;
    }
    // The wave's crest sits on this bar when progress reaches its place in the row.
    const wave = Math.cos(2 * Math.PI * (progress.value - index / count));
    return 0.45 + 0.55 * (0.5 + 0.5 * wave);
  });

  return <Group opacity={opacity}>{children}</Group>;
}
