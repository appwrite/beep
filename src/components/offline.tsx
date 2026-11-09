import { SymbolView } from 'expo-symbols';
import { type StyleProp, StyleSheet, Text, View, type ViewStyle } from 'react-native';

import { formatDateTime, formatTime } from '@/alerts/format';
import { radius, space } from '@/theme/tokens';
import { usePalette } from '@/theme/use-palette';

/** Says the screen shows the last copy Beep saved, and from when, so an old "All clear" isn't read as current. */
export function Offline({ since, style }: { since: number; style?: StyleProp<ViewStyle> }) {
  const palette = usePalette();
  const at = new Date(since);
  const today = at.toDateString() === new Date().toDateString();
  const when = since === 0 ? '' : ` from ${today ? formatTime(at.toISOString()) : formatDateTime(at.toISOString())}`;
  return (
    <View
      accessible
      accessibilityRole="alert"
      style={[styles.notice, { backgroundColor: palette.background.warningWeak }, style]}>
      <SymbolView name={{ ios: 'wifi.slash', android: 'wifi_off' }} size={17} tintColor={palette.foreground.warning} />
      <Text style={[styles.text, { color: palette.foreground.primary }]}>
        Can’t reach Appwrite. Showing data{when}.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.s,
    padding: space.m,
    borderRadius: radius.m,
    borderCurve: 'continuous',
  },
  text: {
    flex: 1,
    fontSize: 15,
  },
});
