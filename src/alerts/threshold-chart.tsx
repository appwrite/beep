import * as Haptics from 'expo-haptics';
import { useMemo, useState } from 'react';
import { PanResponder, StyleSheet, View } from 'react-native';
import {
  Canvas,
  Circle,
  DashPathEffect,
  Path,
  RoundedRect,
  Line as Rule,
  Skia,
  Text as Caption,
  useFont,
  vec,
} from 'react-native-skia';

import { snap } from '@/alerts/threshold';
import { textWidth } from '@/charts/measure';
import { ceiling } from '@/charts/usage-chart';
import type { Point } from '@/usage/series';
import { usePalette } from '@/theme/use-palette';

const axisFont = require('@/assets/fonts/AeonikPro-Regular.ttf');
const labelFont = require('@/assets/fonts/AeonikPro-Medium.ttf');

const height = 170;
/** Room above the top gridline for its value, and below the plot for the dates. */
const top = 10;
const bottom = 24;
/** Between the plot's right edge and the values of its gridlines. */
const gap = 8;
/** Glyphs such as K draw a little past their advance, so right-aligned values stop short of the canvas's edge. */
const overhang = 2;

const daily = new Intl.DateTimeFormat('en', { weekday: 'short' });

type Props = {
  points: Point[];
  /** The threshold the monitor has now, dashed. */
  current: number;
  /** The one being picked, solid, and dragged up and down. Without it, the chart only shows the threshold. */
  value?: number;
  onChange?: (value: number) => void;
  format: (value: number) => string;
};

/**
 * The last week of the metric with the monitor's threshold on it, and the new one as a line to drag. The scale holds
 * still while the line is held, and grows to fit it once it's let go. For VoiceOver and TalkBack it's an adjustable
 * element. Without `onChange`, it shows the threshold dashed and takes no touches.
 */
export function ThresholdChart({ points, current, value: picked, onChange, format }: Props) {
  const value = picked ?? current;
  const picking = onChange !== undefined;
  const palette = usePalette();
  const font = useFont(axisFont, 12);
  const bold = useFont(labelFont, 12);
  const [width, setWidth] = useState(0);
  // The scale while the line is held, so the line moves under the finger; null when nothing is held.
  const [frozen, setFrozen] = useState<number | null>(null);
  const peak = Math.max(...points.map((point) => point.value), current, value, 1);
  const fitted = ceiling(peak * 1.15);
  const max = frozen ?? fitted;
  const ticks = [0, max / 2, max];
  const gutter = font === null ? 0 : Math.max(...ticks.map((tick) => textWidth(font, format(tick))));
  const right = width - gutter - gap;
  const plot = height - top - bottom;
  const y = (reading: number) => top + plot * (1 - Math.min(reading, max) / max);
  const x = (index: number) => (right * index) / Math.max(points.length - 1, 1);

  // Made again each render, so its handlers see the latest value and scale. They read only where the finger is.
  const responder = useMemo(() => {
    function move(at: number) {
      const reading = max * (1 - (Math.min(Math.max(at, top), top + plot) - top) / plot);
      const next = snap(Math.max(reading, 0));
      if (next !== value && onChange !== undefined) {
        Haptics.selectionAsync();
        onChange(next);
      }
    }
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      // The sheet's own drag would dismiss it, so the chart keeps the touch once it has it.
      onPanResponderTerminationRequest: () => false,
      onShouldBlockNativeResponder: () => true,
      onPanResponderGrant: (event) => {
        setFrozen(max);
        move(event.nativeEvent.locationY);
      },
      onPanResponderMove: (event) => move(event.nativeEvent.locationY),
      onPanResponderRelease: () => setFrozen(null),
      onPanResponderTerminate: () => setFrozen(null),
    });
  }, [max, plot, value, onChange]);

  const line = Skia.PathBuilder.Make();
  const area = Skia.PathBuilder.Make();
  points.forEach((point, index) => {
    if (index === 0) {
      line.moveTo(x(index), y(point.value));
      area.moveTo(x(index), y(0));
    } else {
      line.lineTo(x(index), y(point.value));
    }
    area.lineTo(x(index), y(point.value));
  });
  area.lineTo(x(points.length - 1), y(0));
  area.close();

  const label = format(value);
  const pill = bold === null ? 0 : textWidth(bold, label) + 16;
  const last = points.at(-1);
  const dates = points.length > 1 ? [points[0], points[Math.floor(points.length / 2)], points[points.length - 1]] : [];

  const access = picking
    ? {
        accessibilityRole: 'adjustable' as const,
        accessibilityLabel: 'Threshold',
        accessibilityValue: { text: label },
        accessibilityActions: [{ name: 'increment' }, { name: 'decrement' }],
        onAccessibilityAction: ({ nativeEvent }: { nativeEvent: { actionName: string } }) =>
          onChange(snap(value * (nativeEvent.actionName === 'increment' ? 1.05 : 0.95))),
        ...responder.panHandlers,
      }
    : {
        accessibilityLabel: `Last week${last === undefined ? '' : `, now ${format(last.value)}`}, threshold ${label}`,
      };

  return (
    <View accessible onLayout={(event) => setWidth(event.nativeEvent.layout.width)} style={styles.chart} {...access}>
      {width > 0 && font !== null && bold !== null && (
        <Canvas style={{ width, height }} pointerEvents="none">
          {ticks.map((tick) => (
            <Rule
              key={`rule-${tick}`}
              p1={vec(0, y(tick))}
              p2={vec(right, y(tick))}
              color={palette.chart.grid}
              strokeWidth={StyleSheet.hairlineWidth * 2}
            />
          ))}
          {ticks.map((tick) => (
            <Caption
              key={`tick-${tick}`}
              x={width - textWidth(font, format(tick)) - overhang}
              y={y(tick) + 4}
              text={format(tick)}
              font={font}
              color={palette.chart.label}
            />
          ))}
          {dates.map((point, index) => {
            const text = index === dates.length - 1 ? 'Today' : daily.format(point.time);
            const at =
              index === 0 ? 0 : index === 1 ? right / 2 - textWidth(font, text) / 2 : right - textWidth(font, text);
            return (
              <Caption key={point.time} x={at} y={height - 6} text={text} font={font} color={palette.chart.label} />
            );
          })}
          <Path path={area.build()} color={palette.foreground.primary} opacity={0.06} />
          <Path
            path={line.build()}
            style="stroke"
            strokeWidth={1.5}
            strokeJoin="round"
            color={palette.foreground.secondary}
          />
          {last !== undefined && (
            <Circle cx={x(points.length - 1)} cy={y(last.value)} r={3.5} color={palette.foreground.primary} />
          )}
          {current !== value && (
            <Rule
              p1={vec(0, y(current))}
              p2={vec(right, y(current))}
              color={palette.foreground.tertiary}
              strokeWidth={1}>
              <DashPathEffect intervals={[4, 4]} />
            </Rule>
          )}
          {picking ? (
            <>
              <Rule p1={vec(0, y(value))} p2={vec(right, y(value))} color={palette.chart.line} strokeWidth={2} />
              <RoundedRect
                x={right - pill}
                y={y(value) - 11}
                width={pill}
                height={22}
                r={11}
                color={palette.chart.line}
              />
              <Caption
                x={right - pill + 8}
                y={y(value) + 4}
                text={label}
                font={bold}
                color={palette.foreground.onAccent}
              />
            </>
          ) : (
            <Rule p1={vec(0, y(value))} p2={vec(right, y(value))} color={palette.chart.line} strokeWidth={1.5}>
              <DashPathEffect intervals={[4, 4]} />
            </Rule>
          )}
        </Canvas>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  chart: {
    height,
  },
});
