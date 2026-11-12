import { useState } from 'react';
import { View } from 'react-native';
import { useDerivedValue } from 'react-native-reanimated';
import { Canvas, Group, Line, Rect, Skia, vec } from 'react-native-skia';

import type { Day } from '@/alerts/activity';
import { useHandoff } from '@/charts/handoff';
import { Heartbeat } from '@/charts/heartbeat';
import { usePalette } from '@/theme/use-palette';

/** Stand-in heights for an organization with no monitors, so the card shows what it would hold. */
const sample = [0, 0.3, 0, 0.6, 0, 0, 0.3, 1, 0, 0.3, 0, 0, 0.3, 0];

/** A day with nothing fired keeps a mark this tall on the baseline, so the days still read as days. */
const tick = 3;

type Props = {
  days: Day[];
  height?: number;
  /** Sweeps a heartbeat across the space until the days arrive. */
  loading?: boolean;
  /** Draws faded stand-in bars instead of `days`. */
  placeholder?: boolean;
};

/** One bar a day of alerts fired, with the critical ones at its foot in the critical red. */
export function Bars({ days, height = 96, loading = false, placeholder = false }: Props) {
  const palette = usePalette();
  const [width, setWidth] = useState(0);
  const { settled, sweep } = useHandoff(loading);
  const clip = useDerivedValue(() => Skia.XYWHRect(0, 0, width * sweep.value, height));
  const fade = useDerivedValue(() => 1 - sweep.value);

  const count = placeholder ? sample.length : days.length;
  const slot = count === 0 ? 0 : width / count;
  const bar = Math.min(slot * 0.7, 24);
  const top = Math.max(...days.map((day) => day.fired), 1);

  const bars = Array.from({ length: count }, (_, index) => {
    const x = index * slot + (slot - bar) / 2;
    const share = placeholder ? sample[index] : days[index].fired / top;
    if (share === 0) {
      return <Rect key={index} x={x} y={height - tick} width={bar} height={tick} color={palette.border.strong} />;
    }
    const tall = Math.max(share * height, tick * 2);
    // A round top and a square foot, like the console's bars: the shape runs one radius under the baseline,
    // where the canvas ends.
    const radius = Math.min(bar / 2, tall);
    const shape = Skia.RRectXY(Skia.XYWHRect(x, height - tall, bar, tall + radius), radius, radius);
    if (placeholder) {
      return (
        <Group key={index} clip={shape}>
          <Rect x={x} y={height - tall} width={bar} height={tall} color={palette.surface.raised} />
        </Group>
      );
    }
    const critical = (days[index].critical / days[index].fired) * tall;
    return (
      <Group key={index} clip={shape}>
        <Rect x={x} y={height - tall} width={bar} height={tall} color={palette.background.error} opacity={0.55} />
        {critical > 0 && (
          <Rect x={x} y={height - critical} width={bar} height={critical} color={palette.background.critical} />
        )}
      </Group>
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
          {!settled && (
            <Group clip={clip} invertClip>
              <Heartbeat width={width} height={height} opacity={fade} />
            </Group>
          )}
          <Group clip={clip}>
            <Line p1={vec(0, height - 0.5)} p2={vec(width, height - 0.5)} color={palette.chart.grid} strokeWidth={1} />
            {bars}
          </Group>
        </Canvas>
      )}
    </View>
  );
}
