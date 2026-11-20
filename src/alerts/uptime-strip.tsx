import { StyleSheet, Text, View } from 'react-native';

import type { Alert } from '@/alerts/model';
import { space } from '@/theme/tokens';
import { usePalette } from '@/theme/use-palette';

export const stripDays = 30;

type Day = 'up' | 'down' | 'none';

/**
 * The last 30 days of a probe monitor, a bar a day: red where one of its alerts was firing, grey before the monitor
 * existed. The alerts are the monitor's own, from the last 30 days.
 */
export function UptimeStrip({ alerts, since }: { alerts: Alert[]; since: string }) {
  const palette = usePalette();
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const created = new Date(since).getTime();
  const days: Day[] = Array.from({ length: stripDays }, (_, index) => {
    const start = new Date(today.getFullYear(), today.getMonth(), today.getDate() - (stripDays - 1 - index)).getTime();
    const end = start + 86_400_000;
    if (end <= created) {
      return 'none';
    }
    const down = alerts.some((alert) => {
      const from = new Date(alert.$createdAt).getTime();
      const to = alert.resolvedAt === null ? now.getTime() : new Date(alert.resolvedAt).getTime();
      return from < end && to >= start;
    });
    return down ? 'down' : 'up';
  });
  const failing = days.filter((day) => day === 'down').length;
  const colors = {
    up: palette.foreground.success,
    down: palette.foreground.error,
    none: palette.surface.raised,
  };

  return (
    <View
      accessible
      accessibilityLabel={`Last 30 days: ${failing === 0 ? 'no alerts' : `an alert fired on ${failing} ${failing === 1 ? 'day' : 'days'}`}`}
      style={styles.block}>
      <View style={styles.strip}>
        {days.map((day, index) => (
          <View key={index} style={[styles.day, { backgroundColor: colors[day], opacity: day === 'up' ? 0.8 : 1 }]} />
        ))}
      </View>
      <View style={styles.labels}>
        <Text style={[styles.label, { color: palette.chart.label }]}>30 days ago</Text>
        <Text style={[styles.label, { color: palette.chart.label }]}>Today</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  block: {
    gap: space.xxs,
    marginTop: space.m,
  },
  strip: {
    flexDirection: 'row',
    gap: 2,
  },
  day: {
    flex: 1,
    height: 26,
    borderRadius: 2,
  },
  labels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  label: {
    fontSize: 11,
  },
});
