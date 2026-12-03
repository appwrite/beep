import { useQuery } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert as Dialog, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { initialWindowMetrics } from 'react-native-safe-area-context';

import { thresholdChange } from '@/alerts/api';
import { formatShort, formatValue, scaleOf } from '@/alerts/format';
import { conditionOf, findMonitor } from '@/alerts/model';
import { monitorHistoryQuery, monitorsQuery } from '@/alerts/queries';
import { nudge, snap, suggest } from '@/alerts/threshold';
import { ThresholdChart } from '@/alerts/threshold-chart';
import { useMonitorUpdate } from '@/alerts/use-monitor-update';
import { track } from '@/analytics/tracker';
import { isForbidden } from '@/appwrite/client';
import { projectsQuery } from '@/projects/api';
import { trim } from '@/usage/format';
import { fonts, radius, space } from '@/theme/tokens';
import { usePalette } from '@/theme/use-palette';

type Params = {
  organizationId: string;
  monitorId: string;
  projectId?: string;
  /** `1` from an alert that outlasted its monitor's window: open on a value that would have stayed quiet all week. */
  suggest?: string;
};

const android = Platform.OS === 'android';

/**
 * Changes a usage monitor's threshold, in a sheet sized to its content. It opens on the current threshold, or, for an
 * alert that outlasted its window, on a value that would have stayed quiet all last week: on a fresh alert that week
 * holds the spike itself, and the suggestion would silence it. The number, − and +, and the line on the chart all
 * change it. Only the threshold changes: the window, severity and who hears about it stay as they are.
 */
export default function Threshold() {
  const palette = usePalette();
  const { organizationId, monitorId, projectId, suggest: suggesting } = useLocalSearchParams<Params>();
  const monitors = useQuery(monitorsQuery(organizationId));
  const projects = useQuery(projectsQuery(organizationId));
  const monitor = findMonitor(monitors.data, monitorId, projectId);
  const project = projects.data?.find((entry) => entry.id === monitor?.projectId) ?? null;
  const history = useQuery(monitorHistoryQuery(project, monitor));
  const update = useMonitorUpdate(organizationId);
  const condition = monitor === undefined ? null : conditionOf(monitor);
  const [picked, setPicked] = useState<number | null>(null);
  const [text, setText] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [forbidden, setForbidden] = useState(false);

  const points = history.data ?? [];
  const current = condition?.threshold ?? 0;
  const suggested =
    condition === null || history.data === undefined || suggesting !== '1'
      ? current
      : suggest(points, condition.comparator, current);
  const value = picked ?? suggested;
  // The unit the number is typed in holds still while it changes, so 950 MB going up reads 1,000 MB, not 1 GB.
  const scale = useMemo(
    () => (condition === null ? { factor: 1, unit: '' } : scaleOf(condition, Math.max(current, suggested))),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [condition?.metric, current, suggested],
  );

  if (monitor === undefined || condition === null) {
    return (
      <View style={[styles.sheet, { backgroundColor: palette.background.default }]}>
        <Text style={[styles.from, { color: palette.foreground.tertiary }]}>
          {monitors.isError
            ? monitors.error.message
            : monitors.isSuccess
              ? 'This monitor no longer exists.'
              : 'Loading monitor…'}
        </Text>
      </View>
    );
  }

  const format = (reading: number) => formatValue(condition, reading);
  const shown = text ?? trim(value / scale.factor);
  // What's typed counts only as a number above zero; until it is, Save waits rather than send the last good value.
  const valid = text === null || parse(text) !== null;
  const changed = valid && value !== current && value > 0;
  const from = value === current ? 'unchanged' : `${value > current ? 'up' : 'down'} from ${format(current)}`;

  function pick(next: number) {
    setPicked(next);
    setText(null);
  }

  function step(by: 1 | -1) {
    Haptics.selectionAsync();
    pick(nudge(value, by));
  }

  function type(input: string) {
    setText(input);
    const number = parse(input);
    if (number !== null) {
      setPicked(number * scale.factor);
    }
  }

  async function save() {
    if (!changed || monitor === undefined) {
      return;
    }
    setSaving(true);
    setForbidden(false);
    try {
      await update(monitor, thresholdChange(monitor, value));
      track('threshold_changed', { path: '/threshold', props: { direction: value > current ? 'up' : 'down' } });
      router.back();
    } catch (caught) {
      if (isForbidden(caught)) {
        setForbidden(true);
      } else {
        Dialog.alert('Couldn’t change the threshold', caught instanceof Error ? caught.message : String(caught));
      }
    } finally {
      setSaving(false);
    }
  }

  const header = android ? (
    <View style={styles.androidHead}>
      <View style={[styles.handle, { backgroundColor: palette.foreground.tertiary }]} />
      <Text style={[styles.androidTitle, { color: palette.foreground.primary }]}>Adjust threshold</Text>
    </View>
  ) : (
    <View style={styles.iosHead}>
      <Pressable accessibilityRole="button" onPress={() => router.back()} hitSlop={space.m} style={styles.side}>
        <Text style={[styles.action, { color: palette.foreground.accent }]}>Cancel</Text>
      </Pressable>
      <Text style={[styles.iosTitle, { color: palette.foreground.primary }]}>Adjust threshold</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: !changed || saving }}
        disabled={!changed || saving}
        onPress={save}
        hitSlop={space.m}
        style={[styles.side, styles.end]}>
        <Text
          style={[
            styles.action,
            styles.strong,
            { color: changed && !saving ? palette.foreground.accent : palette.foreground.weak },
          ]}>
          {saving ? 'Saving…' : 'Save'}
        </Text>
      </Pressable>
    </View>
  );

  return (
    <View
      style={[
        styles.sheet,
        {
          backgroundColor: android ? palette.surface.card : palette.background.default,
          // Android draws the sheet under the gesture bar, and inside the sheet the insets read zero.
          paddingBottom: space.l + (android ? (initialWindowMetrics?.insets.bottom ?? 0) : 0),
        },
      ]}>
      {header}
      <View style={styles.big}>
        <Stepper label="−" hint="Lower by one step" onPress={() => step(-1)} />
        <View style={styles.number}>
          <View style={styles.reading}>
            {/* A text input doesn't grow with what's typed, so a hidden copy of the text sizes it. */}
            <View>
              <Text style={[styles.input, styles.sizer]} accessibilityElementsHidden importantForAccessibility="no">
                {shown}
              </Text>
              <TextInput
                accessibilityLabel="Threshold"
                value={shown}
                onChangeText={type}
                onBlur={() => {
                  setText(null);
                  setPicked(snap(value));
                }}
                keyboardType="decimal-pad"
                selectTextOnFocus
                style={[styles.input, styles.field, { color: palette.foreground.primary }]}
              />
            </View>
            <Text style={[styles.unit, { color: palette.foreground.secondary }]}>{scale.unit}</Text>
          </View>
          <Text style={[styles.from, { color: palette.foreground.tertiary }]}>{from}</Text>
        </View>
        <Stepper label="+" hint="Raise by one step" onPress={() => step(1)} />
      </View>
      <View style={[styles.chart, { backgroundColor: palette.surface.card, borderColor: palette.surface.edge }]}>
        <ThresholdChart
          points={points}
          current={current}
          value={value}
          onChange={pick}
          format={(reading) => formatShort(condition, reading)}
        />
      </View>
      {forbidden && (
        <View style={[styles.error, { backgroundColor: palette.background.errorWeak }]}>
          <Text style={[styles.errorTitle, { color: palette.foreground.error }]}>You can’t edit monitors</Text>
          <Text style={[styles.errorBody, { color: palette.foreground.secondary }]}>
            Ask an owner of {project?.name ?? 'the project'} to change it.
          </Text>
        </View>
      )}
      {android && (
        <View style={styles.androidActions}>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.back()}
            style={[styles.androidButton, { borderColor: palette.border.strong }]}>
            <Text style={[styles.androidLabel, { color: palette.foreground.accent }]}>Cancel</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: !changed || saving }}
            disabled={!changed || saving}
            onPress={save}
            style={[
              styles.androidButton,
              { backgroundColor: changed && !saving ? palette.background.accent : palette.surface.raised },
            ]}>
            <Text
              style={[
                styles.androidLabel,
                { color: changed && !saving ? palette.foreground.onAccent : palette.foreground.tertiary },
              ]}>
              {saving ? 'Saving…' : 'Save'}
            </Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

/** A typed threshold, with a comma or a point for decimals; null unless it's a number above zero. */
function parse(input: string): number | null {
  const number = Number(input.trim().replace(',', '.'));
  return input.trim() !== '' && Number.isFinite(number) && number > 0 ? number : null;
}

function Stepper({ label, hint, onPress }: { label: string; hint: string; onPress: () => void }) {
  const palette = usePalette();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={hint}
      onPress={onPress}
      style={({ pressed }) => [
        styles.stepper,
        { backgroundColor: palette.surface.raised, opacity: pressed ? 0.7 : 1 },
      ]}>
      <Text style={[styles.stepperLabel, { color: palette.foreground.primary }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // Sized by its content: a sheet that fits its contents can't take its height from flex.
  sheet: {
    paddingHorizontal: android ? space.xl : space.l,
    paddingBottom: space.l,
    gap: space.xl,
  },
  iosHead: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: space.xl,
  },
  side: {
    width: 72,
  },
  end: {
    alignItems: 'flex-end',
  },
  iosTitle: {
    flex: 1,
    textAlign: 'center',
    fontSize: 17,
    fontWeight: '600',
  },
  action: {
    fontSize: 17,
  },
  strong: {
    fontWeight: '600',
  },
  androidHead: {
    gap: space.l,
  },
  handle: {
    alignSelf: 'center',
    width: 32,
    height: 4,
    borderRadius: 2,
    marginTop: space.l + space.xxs,
    opacity: 0.6,
  },
  androidTitle: {
    fontSize: 22,
  },
  big: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.m,
  },
  number: {
    flex: 1,
    alignItems: 'center',
    gap: space.xxs,
  },
  reading: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: space.xs,
  },
  sizer: {
    opacity: 0,
  },
  field: {
    ...StyleSheet.absoluteFill,
  },
  input: {
    fontFamily: fonts.brand,
    fontWeight: '500',
    fontSize: 46,
    letterSpacing: -1.5,
    padding: 0,
    fontVariant: ['tabular-nums'],
  },
  unit: {
    fontFamily: fonts.brand,
    fontSize: 22,
  },
  from: {
    fontSize: 14,
    fontVariant: ['tabular-nums'],
  },
  stepper: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperLabel: {
    fontSize: 24,
    lineHeight: 28,
  },
  chart: {
    padding: space.m,
    paddingBottom: space.xs,
    borderRadius: radius.m + space.xxs,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
  },
  error: {
    padding: space.m + space.xxs,
    gap: space.xxs,
    borderRadius: radius.m + space.xxs,
    borderCurve: 'continuous',
  },
  errorTitle: {
    fontSize: 15,
    fontWeight: '600',
  },
  errorBody: {
    fontSize: 15,
  },
  androidActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  androidButton: {
    height: 40,
    paddingHorizontal: space.xl + space.xxs,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  androidLabel: {
    fontSize: 14,
    fontWeight: '500',
    letterSpacing: 0.1,
  },
});
