import { Pressable, StyleSheet, Text, View } from 'react-native';

import { formatAgo, formatComparison, formatDuration, formatTime, metricLabel, ratio } from '@/alerts/format';
import { type Alert, isBudget, projectOf } from '@/alerts/model';
import { StatusPill } from '@/components/status-pill';
import { fonts, radius, space } from '@/theme/tokens';
import { usePalette } from '@/theme/use-palette';

export function AlertRow({ alert, onPress, inset = true }: { alert: Alert; onPress: () => void; inset?: boolean }) {
  const palette = usePalette();
  const firing = alert.status === 'firing';
  const where = isBudget(alert) ? 'Organization budget' : alert.projectName || projectOf(alert);
  // The gauge runs to 125% of the threshold, so the threshold mark sits at 80%.
  const fill = Math.min(ratio(alert, firing ? alert.value : alert.peak), 1.25) / 1.25;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${alert.name}, ${alert.status}`}
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        inset && styles.inset,
        {
          backgroundColor: pressed ? palette.background.secondary : palette.background.primary,
          borderColor: firing && alert.critical ? palette.border.error : palette.border.neutral,
        },
      ]}>
      <View style={styles.top}>
        <View style={styles.pills}>
          <StatusPill status={alert.status} />
          {alert.critical && <StatusPill status="critical" />}
          {isBudget(alert) && <StatusPill status="budget" />}
        </View>
        <Text style={[styles.time, { color: palette.foreground.tertiary }]}>
          {firing ? formatAgo(alert.$createdAt) : formatTime(alert.resolvedAt || alert.$updatedAt)}
        </Text>
      </View>
      <Text style={[styles.name, { color: palette.foreground.primary }]} numberOfLines={1}>
        {alert.name}
      </Text>
      <Text style={[styles.where, { color: palette.foreground.secondary }]} numberOfLines={1}>
        {metricLabel(alert)} · {where}
      </Text>
      <View style={styles.reading}>
        <Text style={[styles.comparison, { color: palette.foreground.primary }]}>{formatComparison(alert)}</Text>
        {!firing && alert.resolvedAt !== null && (
          <Text style={[styles.duration, { color: palette.foreground.tertiary }]}>
            fired for {formatDuration(alert.$createdAt, alert.resolvedAt)}
          </Text>
        )}
      </View>
      <View style={[styles.track, { backgroundColor: palette.background.neutralWeak }]}>
        <View
          style={[
            styles.fill,
            {
              width: `${fill * 100}%`,
              backgroundColor: firing ? palette.foreground.error : palette.foreground.tertiary,
            },
          ]}
        />
        <View style={[styles.mark, { backgroundColor: palette.foreground.primary }]} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  inset: {
    marginHorizontal: space.l,
  },
  card: {
    padding: space.l,
    gap: space.xs,
    borderRadius: radius.l,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
  },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.s,
    marginBottom: space.xxs,
  },
  pills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    flexShrink: 1,
    gap: space.xs,
  },
  time: {
    fontSize: 13,
  },
  name: {
    fontFamily: fonts.brand,
    fontWeight: '500',
    fontSize: 18,
  },
  where: {
    fontSize: 14,
  },
  reading: {
    flexDirection: 'row',
    gap: space.s,
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginTop: space.xs,
  },
  comparison: {
    flexShrink: 1,
    fontFamily: fonts.mono,
    fontSize: 14,
  },
  duration: {
    fontSize: 13,
  },
  track: {
    height: 4,
    borderRadius: 2,
    overflow: 'hidden',
    marginTop: space.xxs,
  },
  fill: {
    height: 4,
    borderRadius: 2,
  },
  mark: {
    position: 'absolute',
    left: '80%',
    width: 2,
    top: 0,
    bottom: 0,
    opacity: 0.4,
  },
});
