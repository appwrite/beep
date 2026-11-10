import { Pressable, StyleSheet, Text } from 'react-native';

import { space } from '@/theme/tokens';
import { usePalette } from '@/theme/use-palette';

/** A filter to turn on and off: outlined while off, filled while on. */
export function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  const palette = usePalette();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.chip,
        {
          backgroundColor: selected ? palette.foreground.primary : pressed ? palette.overlay.pressed : 'transparent',
          borderColor: selected ? palette.foreground.primary : palette.border.strong,
        },
      ]}>
      <Text style={[styles.label, { color: selected ? palette.background.default : palette.foreground.primary }]}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    paddingHorizontal: space.m,
    height: 34,
    justifyContent: 'center',
    borderRadius: 17,
    borderWidth: 1,
  },
  label: {
    fontSize: 15,
    fontWeight: '500',
  },
});
