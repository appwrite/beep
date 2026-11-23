import { Pressable, StyleSheet, Text, View } from 'react-native';

import { formatValue } from '@/alerts/format';
import { conditionOf, type Monitor } from '@/alerts/model';
import type { Budget } from '@/alerts/timeline';
import { Card } from '@/components/card';
import { StatusPill } from '@/components/status-pill';
import { fonts, radius, space } from '@/theme/tokens';
import { usePalette } from '@/theme/use-palette';

/**
 * The organization's budget monitors on one card: they all read the same share of the budget, so the card says it
 * once, draws where each threshold that can fire sits on a bar, and lists the thresholds, each opening its own
 * monitor. A paused threshold says so and has no tick, since it won't fire. Reaching the budget is a heads-up rather
 * than an outage, so a reached threshold reads amber whatever the monitor's severity.
 */
export function BudgetRow({ budget, onOpen }: { budget: Budget; onOpen: (monitor: Monitor) => void }) {
  const palette = usePalette();
  const { monitors } = budget;
  const enabled = monitors.filter((monitor) => monitor.enabled);
  const readings = enabled.map((monitor) => monitor.value).filter((value) => value !== null);
  const value = readings.length > 0 ? Math.max(...readings) : null;
  const thresholds = monitors.map((monitor) => conditionOf(monitor).threshold);
  const scale = Math.max(100, ...thresholds, value ?? 0);
  const next = enabled.find((monitor) => monitor.status !== 'firing' && (value ?? 0) < conditionOf(monitor).threshold);
  const firing = enabled.some((monitor) => monitor.status === 'firing');
  const percent = (amount: number) => formatValue(conditionOf(monitors[0]), amount);

  const reading = enabled.length === 0 ? 'Paused' : value === null ? 'No usage yet' : `${percent(value)} used`;
  const upcoming =
    enabled.length === 0
      ? `fires at ${thresholds.map(percent).join(', ')}`
      : next === undefined
        ? 'every threshold reached'
        : `next alert at ${percent(conditionOf(next).threshold)}`;

  return (
    <Card
      onPress={() => onOpen(next ?? monitors[monitors.length - 1])}
      label={`Budget, ${reading}, ${upcoming}, Warning${firing ? ', firing' : ''}`}
      actions={monitors.map((monitor) => ({
        name: monitor.$id,
        label: `Open ${monitor.name}${monitor.enabled ? '' : ', paused'}`,
      }))}
      onAction={(event) => {
        const monitor = monitors.find((candidate) => candidate.$id === event.nativeEvent.actionName);
        if (monitor !== undefined) {
          onOpen(monitor);
        }
      }}
      style={styles.inset}>
      <View style={styles.top}>
        <Text style={[styles.name, { color: palette.foreground.primary }]}>Budget</Text>
        <View style={styles.pills}>
          {firing && <StatusPill status="firing" />}
          <StatusPill status="warning" />
        </View>
      </View>
      <Text
        style={[
          styles.reading,
          { color: enabled.length === 0 ? palette.foreground.tertiary : palette.foreground.primary },
        ]}>
        {reading} <Text style={{ color: palette.foreground.secondary }}>· {upcoming}</Text>
      </Text>
      <View style={[styles.track, { backgroundColor: palette.background.neutralWeak }]}>
        {value !== null && (
          <View
            style={[
              styles.fill,
              {
                width: `${(Math.min(value, scale) / scale) * 100}%`,
                backgroundColor: firing ? palette.chart.severity.warning : palette.foreground.secondary,
              },
            ]}
          />
        )}
        {enabled.map((monitor) => {
          const threshold = conditionOf(monitor).threshold;
          return (
            <View
              key={monitor.$id}
              style={[
                styles.tick,
                { left: `${(threshold / scale) * 100}%`, backgroundColor: palette.foreground.primary },
                threshold >= scale && styles.end,
              ]}
            />
          );
        })}
      </View>
      <View style={styles.thresholds}>
        {monitors.map((monitor) => {
          const crossed =
            monitor.enabled && (monitor.status === 'firing' || (value ?? 0) >= conditionOf(monitor).threshold);
          const label = percent(conditionOf(monitor).threshold);
          return (
            <Pressable
              key={monitor.$id}
              accessibilityRole="button"
              accessibilityLabel={`${monitor.name}${monitor.enabled ? '' : ', paused'}`}
              hitSlop={space.xs}
              onPress={() => onOpen(monitor)}
              style={({ pressed }) => [
                styles.threshold,
                { backgroundColor: pressed ? palette.surface.raised : palette.surface.nested },
              ]}>
              <Text
                style={[
                  styles.label,
                  {
                    color: !monitor.enabled
                      ? palette.foreground.tertiary
                      : crossed
                        ? palette.severity.warning.foreground
                        : palette.foreground.primary,
                  },
                ]}>
                {monitor.enabled ? label : `${label} · Paused`}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <Text style={[styles.where, { color: palette.foreground.tertiary }]} numberOfLines={1}>
        Organization · {monitors.length} thresholds
      </Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  inset: {
    marginHorizontal: space.l,
  },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.s,
  },
  pills: {
    flexDirection: 'row',
    gap: space.xs,
  },
  name: {
    flexShrink: 1,
    fontFamily: fonts.brand,
    fontWeight: '500',
    fontSize: 17,
    letterSpacing: -0.2,
  },
  reading: {
    fontSize: 15,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
    marginTop: space.xxs,
  },
  track: {
    height: 6,
    borderRadius: 3,
    marginVertical: space.s,
  },
  fill: {
    height: '100%',
    borderRadius: 3,
  },
  tick: {
    position: 'absolute',
    top: -3,
    width: 2,
    height: 12,
    marginLeft: -1,
    borderRadius: 1,
  },
  end: {
    marginLeft: -2,
  },
  thresholds: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space.s,
  },
  threshold: {
    paddingHorizontal: space.m,
    paddingVertical: space.xs,
    borderRadius: radius.m,
    borderCurve: 'continuous',
  },
  label: {
    fontSize: 13,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
  },
  where: {
    fontSize: 13,
    marginTop: space.xs,
  },
});
