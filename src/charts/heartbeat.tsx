import { useEffect, useMemo } from 'react';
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
import { Path, Skia } from 'react-native-skia';

import { usePalette } from '@/theme/use-palette';

/** How far the trace's tail runs behind its head, as a share of the width. */
const tail = 0.45;

const period = 1800;

/**
 * A monitor's trace: flat, two beats, swept left to right and fading out behind itself. Every trace keeps
 * time with the clock rather than with its own mount, so traces on one screen beat together and a trace that
 * remounts picks up where the last one was.
 */
export function Heartbeat({ width, height, opacity }: { width: number; height: number; opacity: SharedValue<number> }) {
  const palette = usePalette();
  const reduced = useReducedMotion();
  const span = 1 + tail;
  const progress = useSharedValue(reduced ? tail : 0);

  useEffect(() => {
    if (reduced) {
      return;
    }
    const phase = (Date.now() % period) / period;
    progress.value = phase * span;
    progress.value = withSequence(
      withTiming(span, { duration: (1 - phase) * period, easing: Easing.linear }),
      withRepeat(
        withSequence(withTiming(0, { duration: 0 }), withTiming(span, { duration: period, easing: Easing.linear })),
        -1,
      ),
    );
    return () => cancelAnimation(progress);
  }, [progress, reduced, span]);

  const path = useMemo(() => {
    const builder = Skia.PathBuilder.Make();
    const base = height * 0.62;
    const peak = Math.max(height - 4, 8);
    const beat = (center: number) => {
      const x = center * width;
      const unit = Math.min(width * 0.03, 8);
      builder.lineTo(x - 2 * unit, base);
      builder.lineTo(x - unit, base + peak * 0.12);
      builder.lineTo(x, base - peak * 0.62);
      builder.lineTo(x + unit, base + peak * 0.3);
      builder.lineTo(x + 2 * unit, base);
    };
    builder.moveTo(0, base);
    beat(0.3);
    beat(0.72);
    builder.lineTo(width, base);
    return builder.build();
  }, [width, height]);

  const end = useDerivedValue(() => Math.min(progress.value, 1));
  const start = useDerivedValue(() => Math.max(progress.value - tail, 0));

  return (
    <Path
      path={path}
      start={start}
      end={end}
      opacity={opacity}
      style="stroke"
      strokeWidth={1.5}
      strokeJoin="round"
      strokeCap="round"
      color={palette.chart.line}
    />
  );
}
