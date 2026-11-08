import { StyleSheet, Text, View } from 'react-native';

import { formatReading, formatWatched } from '@/alerts/format';
import { isBudget, type Monitor } from '@/alerts/model';
import { Card } from '@/components/card';
import { StatusPill } from '@/components/status-pill';
import { fonts, space } from '@/theme/tokens';
import { usePalette } from '@/theme/use-palette';

/**
 * A monitor the organization has set: what it watches and how close the reading is to firing. Cloud names
 * budget monitors after the threshold (`Budget cap reached`), which reads like something that already fired,
 * so the row leads with the metric and the reading and keeps the name as a footnote.
 */
export function MonitorRow({ monitor, project, onPress }: { monitor: Monitor; project: string; onPress?: () => void }) {
  const palette = usePalette();
  const firing = monitor.enabled && monitor.status === 'firing';
  const budget = isBudget(monitor);
  const watched = budget ? 'Budget' : formatWatched(monitor);
  const reading = monitor.enabled ? formatReading(monitor) : `Paused · ${formatReading({ ...monitor, value: null })}`;

  return (
    <Card
      onPress={onPress}
      label={`${watched}, ${reading}, ${monitor.name}${firing ? ', firing' : ''}`}
      style={[styles.inset, firing && monitor.critical && { borderColor: palette.border.error }]}>
      <View style={styles.top}>
        <Text style={[styles.name, { color: palette.foreground.primary }]} numberOfLines={1}>
          {watched}
        </Text>
        <View style={styles.pills}>
          {firing && <StatusPill status="firing" />}
          {monitor.critical && <StatusPill status="critical" />}
        </View>
      </View>
      <Text
        style={[styles.reading, { color: monitor.enabled ? palette.foreground.primary : palette.foreground.tertiary }]}>
        {reading}
      </Text>
      <Text style={[styles.where, { color: palette.foreground.tertiary }]} numberOfLines={1}>
        {budget ? 'Organization' : project} · {monitor.name}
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
    fontSize: 16,
  },
  where: {
    fontSize: 13,
  },
  reading: {
    fontFamily: fonts.mono,
    fontSize: 13,
    marginTop: space.xxs,
  },
});
