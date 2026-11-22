import { useState } from 'react';
import { Alert as Dialog, Pressable, StyleSheet, Text, View } from 'react-native';

import { thresholdChange } from '@/alerts/api';
import { formatDuration, formatMultiple, formatValue } from '@/alerts/format';
import { type Alert, conditionOf, type Monitor } from '@/alerts/model';
import { clears } from '@/alerts/threshold';
import { useMonitorUpdate } from '@/alerts/use-monitor-update';
import { track } from '@/analytics/tracker';
import { Button } from '@/components/button';
import { radius, space } from '@/theme/tokens';
import { usePalette } from '@/theme/use-palette';

type Props = {
  alert: Alert;
  monitor: Monitor;
  organizationId: string;
  onAdjust: () => void;
};

/**
 * Shown on an alert that has fired for longer than its monitor's window: it won't resolve by waiting, because
 * the threshold sits under what the project normally uses, so the way out is the monitor's threshold. Once the
 * threshold has moved, it says what that does, with a way back to the one the alert fired at.
 */
export function Baseline({ alert, monitor, organizationId, onAdjust }: Props) {
  const palette = usePalette();
  const update = useMonitorUpdate(organizationId);
  const [undoing, setUndoing] = useState(false);
  const multiple = formatMultiple(alert);
  // A monitor that fires below its threshold is cleared by lowering it, and what it caught was a dip.
  const below = alert.comparator?.startsWith('less') ?? false;
  const condition = conditionOf(monitor);

  async function undo() {
    setUndoing(true);
    try {
      await update(monitor, thresholdChange(monitor, alert.threshold));
      track('threshold_change_undone', { path: '/alerts/:id' });
    } catch (caught) {
      Dialog.alert('Couldn’t undo the change', caught instanceof Error ? caught.message : String(caught));
    } finally {
      setUndoing(false);
    }
  }

  if (condition.threshold !== alert.threshold) {
    const resolves = clears(alert.value, condition.comparator, condition.threshold);
    return (
      <View style={[styles.card, { backgroundColor: palette.background.successWeak }]}>
        <View style={styles.row}>
          <Text style={[styles.title, styles.grow, { color: palette.foreground.primary }]}>
            Threshold {condition.threshold > alert.threshold ? 'raised' : 'lowered'} to{' '}
            {formatValue(alert, condition.threshold)}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Undo, back to ${formatValue(alert, alert.threshold)}`}
            accessibilityState={{ disabled: undoing }}
            disabled={undoing}
            hitSlop={space.m}
            onPress={undo}
            style={({ pressed }) => pressed && styles.pressed}>
            <Text style={[styles.undo, { color: palette.foreground.primary }]}>Undo</Text>
          </Pressable>
        </View>
        <Text style={[styles.body, { color: palette.foreground.secondary }]}>
          {resolves ? 'Resolves at the next check.' : 'Still past it, so the alert keeps firing.'}
        </Text>
      </View>
    );
  }

  return (
    <View style={[styles.card, { backgroundColor: palette.background.warningWeak }]}>
      <Text style={[styles.title, { color: palette.foreground.primary }]}>
        Firing for {formatDuration(alert.$createdAt, new Date().toISOString())}
      </Text>
      <Text style={[styles.body, { color: palette.foreground.secondary }]}>
        {multiple === null ? 'This' : `At ${multiple} the threshold, this`} is the project’s usual level, not a{' '}
        {below ? 'dip' : 'spike'}.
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
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.m,
  },
  grow: {
    flex: 1,
  },
  title: {
    fontSize: 17,
    fontWeight: '600',
  },
  body: {
    fontSize: 15,
    lineHeight: 21,
  },
  undo: {
    fontSize: 15,
    fontWeight: '600',
  },
  pressed: {
    opacity: 0.6,
  },
});
