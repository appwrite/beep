import { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import {
  cancelAnimation,
  Easing,
  useDerivedValue,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { Canvas, Path, Skia } from 'react-native-skia';

import { usePalette } from '@/theme/use-palette';

type Props = {
  values: number[];
  height?: number;
  /** Sweeps a heartbeat across the space until the values arrive. */
  loading?: boolean;
};

/** How far the trace's tail runs behind its head, as a share of the width. */
const tail = 0.45;

/** A small trend with a zero baseline and no interaction; a tap on its card opens the full chart. */
export function Sparkline({ values, height = 36, loading = false }: Props) {
  const palette = usePalette();
  const [width, setWidth] = useState(0);

  const { line, area } = useMemo(() => {
    if (width === 0 || values.length < 2) {
      return { line: Skia.PathBuilder.Make().build(), area: Skia.PathBuilder.Make().build() };
    }
    const top = Math.max(...values, 1);
    const inset = 2;
    const x = (index: number) => (index / (values.length - 1)) * width;
    const y = (value: number) => height - inset - (value / top) * (height - 2 * inset);
    const trace = (builder: ReturnType<typeof Skia.PathBuilder.Make>) => {
      builder.moveTo(x(0), y(values[0]));
      values.forEach((value, index) => index > 0 && builder.lineTo(x(index), y(value)));
      return builder;
    };
    return {
      line: trace(Skia.PathBuilder.Make()).build(),
      area: trace(Skia.PathBuilder.Make()).lineTo(width, height).lineTo(0, height).close().build(),
    };
  }, [values, width, height]);

  return (
    <View
      style={{ height }}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
      {width > 0 && loading && <Heartbeat width={width} height={height} />}
      {width > 0 && !loading && (
        <Canvas style={{ width, height }}>
          <Path path={area} color={palette.chart.fill} />
          <Path
            path={line}
            style="stroke"
            strokeWidth={1.5}
            strokeJoin="round"
            strokeCap="round"
            color={palette.chart.line}
          />
        </Canvas>
      )}
    </View>
  );
}

/** A monitor's trace: flat, two beats, swept left to right and fading out behind itself. */
function Heartbeat({ width, height }: { width: number; height: number }) {
  const palette = usePalette();
  const reduced = useReducedMotion();
  const progress = useSharedValue(reduced ? tail : 0);

  useEffect(() => {
    if (reduced) {
      return;
    }
    progress.value = withRepeat(withTiming(1 + tail, { duration: 1800, easing: Easing.linear }), -1);
    return () => cancelAnimation(progress);
  }, [progress, reduced]);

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
    <Canvas style={{ width, height }}>
      <Path
        path={path}
        start={start}
        end={end}
        style="stroke"
        strokeWidth={1.5}
        strokeJoin="round"
        strokeCap="round"
        color={palette.chart.line}
      />
    </Canvas>
  );
}
