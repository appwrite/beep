import { StyleSheet, Text, View } from 'react-native';

import { fonts, radius } from '@/theme/tokens';
import { usePalette } from '@/theme/use-palette';

export type Status = 'firing' | 'resolved' | 'critical' | 'budget';

/** The console's status badge: a tinted pill with a dot and a Source Code Pro label. */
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
      {(status === 'firing' || status === 'resolved') && (
        <View style={[styles.dot, { backgroundColor: tone.foreground }]} />
      )}
      <Text style={[styles.label, { color: tone.foreground }]}>{tone.label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.xs,
    borderCurve: 'continuous',
    alignSelf: 'flex-start',
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  label: {
    fontFamily: fonts.mono,
    fontSize: 11,
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
});
