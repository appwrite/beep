import type { ReactNode } from 'react';
import {
  type AccessibilityActionEvent,
  type AccessibilityActionInfo,
  type LayoutChangeEvent,
  Pressable,
  type StyleProp,
  StyleSheet,
  type ViewStyle,
} from 'react-native';

import { radius, space } from '@/theme/tokens';
import { usePalette } from '@/theme/use-palette';

type Props = {
  children: ReactNode;
  onPress?: () => void;
  /** Opens the card's menu; see `ContextMenu`. */
  onLongPress?: () => void;
  label?: string;
  /** What else a screen reader can do from the card, since it reads the card as one button and hides its children. */
  actions?: AccessibilityActionInfo[];
  onAction?: (event: AccessibilityActionEvent) => void;
  style?: StyleProp<ViewStyle>;
  onLayout?: (event: LayoutChangeEvent) => void;
  /** Sits on another card, so it takes the nested fill. */
  nested?: boolean;
};

/** The surface alerts, metrics and updates sit on; pressable when it leads somewhere. */
export function Card({
  children,
  onPress,
  onLongPress,
  label,
  actions,
  onAction,
  style,
  onLayout,
  nested = false,
}: Props) {
  const palette = usePalette();
  const surface = nested
    ? { backgroundColor: palette.surface.nested, borderColor: 'transparent' }
    : { backgroundColor: palette.surface.card, borderColor: palette.surface.edge };
  const pressable = onPress !== undefined;
  // Always a Pressable, inert without onPress, so a card that becomes tappable once its data arrives keeps
  // its children mounted and their animations running.
  return (
    <Pressable
      accessible={pressable}
      accessibilityRole={pressable ? 'button' : undefined}
      accessibilityLabel={pressable ? label : undefined}
      accessibilityActions={actions}
      onAccessibilityAction={onAction}
      onPress={onPress}
      onLongPress={onLongPress}
      onLayout={onLayout}
      style={({ pressed }) => [
        styles.card,
        surface,
        pressed && pressable && { backgroundColor: palette.surface.raised },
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
