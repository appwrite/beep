import { StyleSheet, Text, View } from 'react-native';

import { radius } from '@/theme/tokens';
import { usePalette } from '@/theme/use-palette';

export type Status = 'firing' | 'resolved' | 'critical' | 'budget';

/** The console's status badge: a tinted pill that names the state. */
export function StatusPill({ status }: { status: Status }) {
  const palette = usePalette();
  const tone = {
    firing: { background: palette.background.errorWeak, foreground: palette.foreground.error, label: 'Firing' },
    resolved: { background: palette.background.successWeak, foreground: palette.foreground.success, label: 'Resolved' },
    critical: { background: palette.background.critical, foreground: palette.foreground.onAccent, label: 'Critical' },
    budget: { background: palette.background.warningWeak, foreground: palette.foreground.warning, label: 'Budget' },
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
