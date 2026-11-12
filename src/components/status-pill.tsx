import { StyleSheet, Text, View } from 'react-native';

import { type Severity, severityLabels } from '@/alerts/severity';
import { radius } from '@/theme/tokens';
import { usePalette } from '@/theme/use-palette';

export type Status = 'firing' | 'resolved' | 'budget' | Severity;

/** The console's status badge: a tinted pill that names the state, or an alert's severity. */
export function StatusPill({ status }: { status: Status }) {
  const palette = usePalette();
  const tone = {
    firing: { background: palette.background.errorWeak, foreground: palette.foreground.error, label: 'Firing' },
    resolved: { background: palette.background.successWeak, foreground: palette.foreground.success, label: 'Resolved' },
    // Neutral, so it doesn't read as the warning severity beside it.
    budget: { background: palette.background.neutralWeak, foreground: palette.foreground.secondary, label: 'Budget' },
    info: { ...palette.severity.info, label: severityLabels.info },
    warning: { ...palette.severity.warning, label: severityLabels.warning },
    error: { ...palette.severity.error, label: severityLabels.error },
    critical: { ...palette.severity.critical, label: severityLabels.critical },
  }[status];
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
  label: {
    fontSize: 13,
    fontWeight: '600',
  },
});
