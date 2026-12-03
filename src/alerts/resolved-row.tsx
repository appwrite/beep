import { SymbolView } from 'expo-symbols';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { formatDuration, formatTime, metricLabel } from '@/alerts/format';
import { type Alert, isBudget } from '@/alerts/model';
import { isProbe } from '@/alerts/probe';
import { severityLabels, severityOf } from '@/alerts/severity';
import { resolvedAt } from '@/alerts/timeline';
import { radius, space } from '@/theme/tokens';
import { usePalette } from '@/theme/use-palette';

type Props = {
  alert: Alert;
  /** The project's name; the organization budget's alerts have none. */
  project: string;
  /** Rows of one day share a rounded box, so the first and last round its corners. */
  first: boolean;
  last: boolean;
  onPress: () => void;
};

/**
 * A resolved alert in the history: a compact grey row rather than a card, so what fired in the past never reads like
 * what fires now. It says when it resolved and how long it fired.
 */
export function ResolvedRow({ alert, project, first, last, onPress }: Props) {
  const palette = usePalette();
  const severity = severityOf(alert);
  const where = isBudget(alert)
    ? 'Organization budget'
    : isProbe(alert)
      ? project
      : `${metricLabel(alert)} · ${project}`;
  const ended = resolvedAt(alert);
  const lasted = formatDuration(alert.$createdAt, ended);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${alert.name}, resolved at ${formatTime(ended)}, fired for ${lasted}, ${severityLabels[severity]}`}
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        first && styles.first,
        last && styles.last,
        !first && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: palette.border.strong },
        { backgroundColor: pressed ? palette.surface.raised : palette.surface.nested },
      ]}>
      <SymbolView name={{ ios: 'checkmark', android: 'check' }} size={15} tintColor={palette.foreground.success} />
      <View style={styles.what}>
        <View style={styles.title}>
          <View style={[styles.dot, { backgroundColor: palette.chart.severity[severity] }]} />
          <Text style={[styles.name, { color: palette.foreground.secondary }]} numberOfLines={1}>
            {alert.name}
          </Text>
        </View>
        <Text style={[styles.detail, { color: palette.foreground.tertiary }]} numberOfLines={1}>
          {where}
        </Text>
      </View>
      <View style={styles.when}>
        <Text style={[styles.detail, { color: palette.foreground.tertiary }]}>{formatTime(ended)}</Text>
        <Text style={[styles.detail, { color: palette.foreground.tertiary }]}>fired {lasted}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.m,
    minHeight: 56,
    marginHorizontal: space.l,
    paddingHorizontal: space.l,
    paddingVertical: space.s,
  },
  first: {
    borderTopLeftRadius: radius.m,
    borderTopRightRadius: radius.m,
  },
  last: {
    borderBottomLeftRadius: radius.m,
    borderBottomRightRadius: radius.m,
  },
  what: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  title: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  name: {
    flexShrink: 1,
    fontSize: 15,
    fontWeight: '500',
  },
  detail: {
    fontSize: 13,
    fontVariant: ['tabular-nums'],
  },
  when: {
    alignItems: 'flex-end',
    gap: 2,
  },
});
