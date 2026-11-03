import { useLocalSearchParams } from 'expo-router';
import { ScrollView, StyleSheet, Text } from 'react-native';

import { fonts, space } from '@/theme/tokens';
import { usePalette } from '@/theme/use-palette';

export default function AlertDetail() {
  const palette = usePalette();
  const { id, status } = useLocalSearchParams<{ id: string; status?: string }>();
  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content}>
      <Text style={[styles.label, { color: palette.foreground.tertiary }]}>ALERT</Text>
      <Text style={[styles.id, { color: palette.foreground.primary }]}>{id}</Text>
      {status !== undefined && <Text style={{ color: palette.foreground.secondary }}>{status}</Text>}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: space.xl,
    gap: space.s,
  },
  label: {
    fontFamily: fonts.mono,
    fontSize: 12,
    letterSpacing: 0.6,
  },
  id: {
    fontFamily: fonts.mono,
    fontSize: 17,
  },
});
