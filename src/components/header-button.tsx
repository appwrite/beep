import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { Pressable, StyleSheet } from 'react-native';

import { usePalette } from '@/theme/use-palette';

/** A Material icon button for Android headers, where native toolbars aren't used. */
export function HeaderButton({
  icon,
  label,
  onPress,
}: {
  icon: SymbolViewProps['name'];
  label: string;
  onPress: () => void;
}) {
  const palette = usePalette();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      android_ripple={{ color: palette.overlay.pressed, borderless: true, radius: 22 }}
      style={styles.button}>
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
});
