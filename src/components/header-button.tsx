import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { Pressable, StyleSheet } from 'react-native';

import { usePalette } from '@/theme/use-palette';

/** A Material icon button for Android headers, where native toolbars aren't used. */
export function HeaderButton({
  icon,
  label,
  onPress,
  disabled = false,
}: {
  icon: SymbolViewProps['name'];
  label: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  const palette = usePalette();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      android_ripple={{ color: palette.overlay.pressed, borderless: true, radius: 22 }}
      style={[styles.button, disabled && styles.disabled]}>
      <SymbolView name={icon} size={24} tintColor={palette.foreground.primary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabled: {
    opacity: 0.4,
  },
});
