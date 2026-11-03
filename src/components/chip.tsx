import { Pressable, StyleSheet, Text } from 'react-native';

import { radius, space } from '@/theme/tokens';
import { usePalette } from '@/theme/use-palette';

export function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  const palette = usePalette();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[
        styles.chip,
        {
          backgroundColor: selected ? palette.foreground.primary : palette.background.primary,
          borderColor: selected ? palette.foreground.primary : palette.border.strong,
        },
      ]}>
      <Text style={[styles.label, { color: selected ? palette.background.default : palette.foreground.secondary }]}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    paddingHorizontal: space.m,
    height: 32,
    justifyContent: 'center',
    borderRadius: radius.xl,
    borderWidth: StyleSheet.hairlineWidth,
  },
  label: {
    fontSize: 14,
    fontWeight: '500',
  },
});
