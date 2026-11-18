import { StyleSheet, Text, View } from 'react-native';

import { formatDuration, formatMultiple, formatWindow } from '@/alerts/format';
import type { Alert, Monitor } from '@/alerts/model';
import { Button } from '@/components/button';
import { radius, space } from '@/theme/tokens';
import { usePalette } from '@/theme/use-palette';

/**
 * Shown on an alert that has fired for longer than its monitor's window: it won't resolve by waiting, because
 * the threshold sits under what the project normally uses, so the way out is the monitor's threshold.
 */
export function Baseline({ alert, monitor, onAdjust }: { alert: Alert; monitor: Monitor; onAdjust: () => void }) {
  const palette = usePalette();
  const multiple = formatMultiple(alert);
  // A monitor that fires below its threshold is cleared by lowering it, and what it caught was a dip.
  const below = alert.comparator?.startsWith('less') ?? false;

  return (
    <View style={[styles.card, { backgroundColor: palette.background.warningWeak }]}>
      <Text style={[styles.title, { color: palette.foreground.primary }]}>
        Firing for {formatDuration(alert.$createdAt, new Date().toISOString())}
      </Text>
      <Text style={[styles.body, { color: palette.foreground.secondary }]}>
        That is longer than the {formatWindow(monitor.window)} this monitor adds up, so this is the project’s usual
        level, not a {below ? 'dip' : 'spike'}
        {multiple === null ? '' : `: ${multiple} the threshold right now`}. {below ? 'Lower' : 'Raise'} the threshold
        and the alert resolves at the next check.
      </Text>
      <Button
        title="Adjust threshold"
        variant="secondary"
        icon={{ ios: 'slider.horizontal.3', android: 'tune' }}
        onPress={onAdjust}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: space.l,
    gap: space.m,
    borderRadius: radius.l,
    borderCurve: 'continuous',
  },
  title: {
    fontSize: 17,
    fontWeight: '600',
  },
  body: {
    fontSize: 15,
    lineHeight: 21,
  },
});
