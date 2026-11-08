import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { useDerivedValue } from 'react-native-reanimated';
import { Canvas, Group, Path, Skia } from 'react-native-skia';

import { useHandoff } from '@/charts/handoff';
import { Heartbeat } from '@/charts/heartbeat';
import { usePalette } from '@/theme/use-palette';

type Props = {
  values: number[];
  height?: number;
  /** Sweeps a heartbeat across the space until the values arrive. */
  loading?: boolean;
};

/** A small trend with a zero baseline and no interaction; a tap on its card opens the full chart. */
export function Sparkline({ values, height = 36, loading = false }: Props) {
  const palette = usePalette();
  const [width, setWidth] = useState(0);
  const { settled, sweep } = useHandoff(loading);

  const clip = useDerivedValue(() => Skia.XYWHRect(0, 0, width * sweep.value, height));
  const fade = useDerivedValue(() => 1 - sweep.value);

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
      {width > 0 && (
        <Canvas style={{ width, height }}>
          {!settled && (
            <Group clip={clip} invertClip>
              <Heartbeat width={width} height={height} opacity={fade} />
            </Group>
          )}
          <Group clip={clip}>
            <Path path={area} color={palette.chart.fill} />
            <Path
              path={line}
              style="stroke"
              strokeWidth={1.5}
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
