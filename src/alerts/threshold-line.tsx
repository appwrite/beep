import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import regular from 'expo-symbols/androidWeights/regular';
import { useState } from 'react';
import { Alert as Dialog, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { thresholdChange } from '@/alerts/api';
import { useEditable } from '@/alerts/editable';
import { formatDuration, formatMultiple, formatValue, outlasts, triggerOf } from '@/alerts/format';
import { type Alert, conditionOf, isBudget, type Monitor } from '@/alerts/model';
import { clears } from '@/alerts/threshold';
import { useMonitorUpdate } from '@/alerts/use-monitor-update';
import { track } from '@/analytics/tracker';
import { radius, space } from '@/theme/tokens';
import { usePalette } from '@/theme/use-palette';

type Props = {
  /** The monitor whose threshold this is; undefined while it loads or once it's gone. */
  monitor: Monitor | undefined;
  /** The alert the screen is about: on an alert, the one it shows; on a monitor, the one firing now, if any. */
  alert?: Alert;
  /** How the organization's monitors loaded: while pending the alert's own threshold stands in and Adjust waits. */
  status: 'pending' | 'error' | 'success';
  organizationId: string;
  /** The screen it's on, for analytics. */
  path: '/alerts/:id' | '/monitors/:id';
};

/**
 * A usage monitor's threshold under its reading, on an alert and on its monitor alike, with the way to change it.
 * The button stays quiet; what changes is the note under it: an alert that outlasted its window says the reading is
 * the project's usual level, and a threshold that moved since the alert fired says what that does, with Undo while it
 * fires. Only an alert that outlasted its window opens the editor on a suggested value: on a fresh alert the last week
 * holds the spike itself, so the suggestion would sit just above the incident.
 */
export function ThresholdLine({ monitor, alert, status, organizationId, path }: Props) {
  const palette = usePalette();
  const update = useMonitorUpdate(organizationId);
  const editable = useEditable(organizationId, monitor?.projectId ?? '');
  const [undoing, setUndoing] = useState(false);
  const condition = monitor === undefined ? undefined : conditionOf(monitor);
  const subject = condition ?? alert;
  if (subject === undefined || (condition === undefined && (alert?.comparator ?? null) === null)) {
    return null;
  }
  const comparator = condition?.comparator ?? alert?.comparator ?? 'greaterThan';
  const threshold = condition?.threshold ?? alert?.threshold ?? 0;
  const format = (value: number) => formatValue(subject, value);
  const budget = isBudget(subject);
  const below = comparator.startsWith('less');
  const firing = alert?.status === 'firing';
  const fired = alert?.threshold ?? threshold;
  const moved = alert !== undefined && condition !== undefined && condition.threshold !== alert.threshold;
  const suggesting = alert !== undefined && monitor !== undefined && !moved && outlasts(alert, monitor);
  const trigger = triggerOf(comparator);

  async function undo() {
    if (monitor === undefined || alert === undefined) {
      return;
    }
    setUndoing(true);
    try {
      await update(monitor, thresholdChange(monitor, alert.threshold));
      track('threshold_change_undone', { path });
    } catch (caught) {
      Dialog.alert('Couldn’t undo the change', caught instanceof Error ? caught.message : String(caught));
    } finally {
      setUndoing(false);
    }
  }

  function adjust() {
    if (monitor === undefined) {
      return;
    }
    router.push({
      pathname: '/threshold',
      params: {
        organizationId,
        monitorId: monitor.$id,
        projectId: monitor.projectId,
        ...(suggesting ? { suggest: '1' } : {}),
      },
    });
  }

  let note: { title: string; body: string; tone: string; undo: boolean } | null = null;
  if (moved && firing) {
    const resolves = alert !== undefined && clears(alert.value, comparator, threshold);
    note = {
      title: `${threshold > fired ? 'Raised' : 'Lowered'} from ${format(fired)}`,
      body: resolves ? 'Resolves at the next check.' : 'Still past it, so the alert keeps firing.',
      tone: resolves ? palette.background.successWeak : palette.background.warningWeak,
      undo: editable,
    };
  } else if (moved) {
    note = {
      title: 'Changed since this alert',
      body: `It fired at ${format(fired)}.`,
      tone: palette.surface.raised,
      undo: false,
    };
  } else if (suggesting && alert !== undefined) {
    const multiple = formatMultiple(alert);
    note = {
      title: `Firing for ${formatDuration(alert.$createdAt, new Date().toISOString())}`,
      body:
        `${multiple === null ? 'This' : `At ${multiple} the threshold, this`} is the project’s usual level, not a ` +
        `${below ? 'dip' : 'spike'}. ${below ? 'Lowering' : 'Raising'} the threshold can resolve it.`,
      tone: palette.background.warningWeak,
      undo: false,
    };
  }

  // Budgets are set in billing, a monitor that's gone or didn't load has nothing to change, and a refusal won't change
  // by retrying.
  const aside = budget
    ? 'Set in billing'
    : monitor === undefined && status === 'success'
      ? 'Monitor deleted'
      : monitor === undefined && status === 'error'
        ? 'Couldn’t load the monitor'
        : editable
          ? null
          : 'Ask an owner to change it';

  return (
    <View style={[styles.line, { borderTopColor: palette.border.neutral }]}>
      <View style={styles.row}>
        <Text style={[styles.label, { color: palette.foreground.secondary }]}>
          {trigger.charAt(0).toUpperCase() + trigger.slice(1)}{' '}
          <Text style={[styles.threshold, { color: palette.foreground.primary }]}>{format(threshold)}</Text>
        </Text>
        {aside !== null ? (
          <Text style={[styles.aside, { color: palette.foreground.tertiary }]}>{aside}</Text>
        ) : (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Adjust threshold"
            accessibilityState={{ disabled: monitor === undefined }}
            disabled={monitor === undefined}
            hitSlop={space.m}
            onPress={adjust}
            style={({ pressed }) => [styles.adjust, pressed && styles.pressed]}>
            <Text
              style={[
                styles.action,
                { color: monitor === undefined ? palette.foreground.weak : palette.foreground.primary },
              ]}>
              Adjust
            </Text>
            <SymbolView
              name={{ ios: 'chevron.right', android: 'chevron_right' }}
              size={Platform.OS === 'android' ? 20 : 13}
              weight={{ ios: 'semibold', android: regular }}
              tintColor={monitor === undefined ? palette.foreground.weak : palette.foreground.tertiary}
            />
          </Pressable>
        )}
      </View>
      {note !== null && (
        <View style={[styles.note, { backgroundColor: note.tone }]}>
          <View style={styles.text}>
            <Text style={[styles.title, { color: palette.foreground.primary }]}>{note.title}</Text>
            <Text style={[styles.body, { color: palette.foreground.secondary }]}>{note.body}</Text>
          </View>
          {note.undo && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Undo, back to ${format(fired)}`}
              accessibilityState={{ disabled: undoing }}
              disabled={undoing}
              hitSlop={space.m}
              onPress={undo}
              style={({ pressed }) => pressed && styles.pressed}>
              <Text style={[styles.action, { color: palette.foreground.primary }]}>Undo</Text>
            </Pressable>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  line: {
    marginTop: space.m,
    paddingTop: space.s,
    gap: space.s,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.m,
    minHeight: 44,
  },
  label: {
    flexShrink: 1,
    fontSize: 15,
    fontVariant: ['tabular-nums'],
  },
  threshold: {
    fontWeight: '600',
  },
  aside: {
    fontSize: 14,
  },
  adjust: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xxs,
    minHeight: 44,
  },
  action: {
    fontSize: 15,
    fontWeight: '600',
  },
  note: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.m,
    padding: space.m,
    borderRadius: radius.m,
    borderCurve: 'continuous',
  },
  text: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontSize: 15,
    fontWeight: '600',
  },
  body: {
    fontSize: 14,
    lineHeight: 20,
  },
  pressed: {
    opacity: 0.6,
  },
});
