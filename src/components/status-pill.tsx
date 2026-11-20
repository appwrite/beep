import { SymbolView } from 'expo-symbols';
import { StyleSheet, Text, View } from 'react-native';

import { isProbe, probeIcon, probeLabel, type ProbeType } from '@/alerts/probe';
import { type Severity, severityLabels } from '@/alerts/severity';
import { radius } from '@/theme/tokens';
import { usePalette } from '@/theme/use-palette';

export type Status = 'firing' | 'resolved' | 'watching' | 'paused' | 'budget' | Severity | ProbeType;

/** The console's status badge: a tinted pill that names the state, an alert's severity, or what a probe checks. */
export function StatusPill({ status }: { status: Status }) {
  const palette = usePalette();
  if (isProbe({ type: status })) {
    // Neutral like the budget pill: it says what the monitor checks, not how bad it is.
    return (
      <View style={[styles.pill, styles.probe, { backgroundColor: palette.background.neutralWeak }]}>
        <SymbolView name={probeIcon(status)} size={12} tintColor={palette.foreground.secondary} />
        <Text style={[styles.label, { color: palette.foreground.secondary }]}>{probeLabel(status)}</Text>
      </View>
    );
  }
  const tone = {
    firing: { background: palette.background.errorWeak, foreground: palette.foreground.error, label: 'Firing' },
    resolved: { background: palette.background.successWeak, foreground: palette.foreground.success, label: 'Resolved' },
    // A monitor that isn't firing: calm like a resolved alert, or neutral while it's switched off.
    watching: {
      background: palette.background.successWeak,
      foreground: palette.foreground.success,
      label: 'Watching',
    },
    paused: { background: palette.background.neutralWeak, foreground: palette.foreground.secondary, label: 'Paused' },
    // Neutral, so it doesn't read as the warning severity beside it.
    budget: { background: palette.background.neutralWeak, foreground: palette.foreground.secondary, label: 'Budget' },
    info: { ...palette.severity.info, label: severityLabels.info },
    warning: { ...palette.severity.warning, label: severityLabels.warning },
    error: { ...palette.severity.error, label: severityLabels.error },
    critical: { ...palette.severity.critical, label: severityLabels.critical },
  }[status as 'firing' | 'resolved' | 'watching' | 'paused' | 'budget' | Severity];
  return (
    <View style={[styles.pill, { backgroundColor: tone.background }]}>
      <Text style={[styles.label, { color: tone.foreground }]}>{tone.label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: radius.xs,
    borderCurve: 'continuous',
    alignSelf: 'flex-start',
  },
  probe: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
  },
});
