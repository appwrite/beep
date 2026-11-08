import { StyleSheet, Text, View } from 'react-native';

import { formatReading, formatWatched } from '@/alerts/format';
import { isBudget, type Monitor } from '@/alerts/model';
import { Card } from '@/components/card';
import { StatusPill } from '@/components/status-pill';
import { fonts, space } from '@/theme/tokens';
import { usePalette } from '@/theme/use-palette';

/** A monitor the organization has set: what it watches and how close the reading is to firing. */
export function MonitorRow({ monitor, project, onPress }: { monitor: Monitor; project: string; onPress?: () => void }) {
  const palette = usePalette();
  const firing = monitor.enabled && monitor.status === 'firing';
  const where = isBudget(monitor) ? 'Organization budget' : `${project} · ${formatWatched(monitor)}`;

  return (
    <Card
      onPress={onPress}
      label={`${monitor.name}, monitor firing`}
      style={[styles.inset, firing && monitor.critical && { borderColor: palette.border.error }]}>
      <View style={styles.top}>
        <Text style={[styles.name, { color: palette.foreground.primary }]} numberOfLines={1}>
          {monitor.name}
        </Text>
        <View style={styles.pills}>
          {firing && <StatusPill status="firing" />}
          {monitor.critical && <StatusPill status="critical" />}
        </View>
      </View>
      <Text style={[styles.where, { color: palette.foreground.secondary }]} numberOfLines={1}>
        {where}
      </Text>
      <Text
        style={[styles.reading, { color: monitor.enabled ? palette.foreground.primary : palette.foreground.tertiary }]}>
        {monitor.enabled ? formatReading(monitor) : `Paused · ${formatReading({ ...monitor, value: null })}`}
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
    fontSize: 14,
  },
  reading: {
    fontFamily: fonts.mono,
    fontSize: 13,
    marginTop: space.xxs,
  },
});
