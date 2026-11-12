import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { useDerivedValue } from 'react-native-reanimated';
import { Canvas, Group, Path, Skia } from 'react-native-skia';
import { type PointsArray, useLinePath } from 'victory-native';

import { useHandoff } from '@/charts/handoff';
import { Heartbeat } from '@/charts/heartbeat';
import { curve } from '@/charts/usage-chart';
import { usePalette } from '@/theme/use-palette';

type Props = {
  values: number[];
  height?: number;
  /** Sweeps a heartbeat across the space until the values arrive. */
  loading?: boolean;
  /** The least the top of the line stands for, so a handful of values stays near the baseline instead of filling the height. */
  floor?: number;
};

/** A small trend line on a zero baseline, with no interaction; a tap on its card opens the full chart. */
export function Sparkline({ values, height = 36, loading = false, floor = 1 }: Props) {
  const palette = usePalette();
  const [width, setWidth] = useState(0);
  const { settled, sweep } = useHandoff(loading);

  const clip = useDerivedValue(() => Skia.XYWHRect(0, 0, width * sweep.value, height));
  const fade = useDerivedValue(() => 1 - sweep.value);

  const points = useMemo<PointsArray>(() => {
    if (width === 0 || values.length < 2) {
      return [];
    }
    const top = Math.max(...values, floor);
    const inset = 2;
    return values.map((value, index) => ({
      x: (index / (values.length - 1)) * width,
      xValue: index,
      y: height - inset - (value / top) * (height - 2 * inset),
      yValue: value,
    }));
  }, [values, width, height, floor]);
  const { path: line } = useLinePath(points, { curveType: curve });

  return (
    <View
      style={{ height }}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
      {width > 0 && (
        <Canvas style={{ width, height }}>
          {!settled && (
            <Group clip={clip} invertClip>
              <Heartbeat width={width} height={height} opacity={fade} />
            </Group>
          )}
          <Group clip={clip}>
            <Path
              path={line}
              style="stroke"
              strokeWidth={1.75}
              strokeJoin="round"
              strokeCap="round"
              color={palette.chart.line}
            />
          </Group>
        </Canvas>
      )}
    </View>
  );
}
