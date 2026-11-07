import type { ReactNode } from 'react';
import { Pressable, type StyleProp, StyleSheet, type ViewStyle } from 'react-native';

import { radius, space } from '@/theme/tokens';
import { usePalette } from '@/theme/use-palette';

type Props = {
  children: ReactNode;
  onPress?: () => void;
  label?: string;
  style?: StyleProp<ViewStyle>;
};

/** The surface alerts, metrics and updates sit on; pressable when it leads somewhere. */
export function Card({ children, onPress, label, style }: Props) {
  const palette = usePalette();
  const surface = { backgroundColor: palette.background.primary, borderColor: palette.border.neutral };
  const pressable = onPress !== undefined;
  // Always a Pressable, inert without onPress, so a card that becomes tappable once its data arrives keeps
  // its children mounted and their animations running.
  return (
    <Pressable
      accessible={pressable}
      accessibilityRole={pressable ? 'button' : undefined}
      accessibilityLabel={pressable ? label : undefined}
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        surface,
        pressed && pressable && { backgroundColor: palette.background.secondary },
        style,
      ]}>
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: space.l,
    gap: space.xs,
    borderRadius: radius.l,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
  },
});
