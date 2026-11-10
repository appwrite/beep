import type { ReactNode } from 'react';
import { StyleSheet, Text } from 'react-native';

import { fonts, space } from '@/theme/tokens';
import { usePalette } from '@/theme/use-palette';

/** The caption over a number or a group of rows, a step quieter than what it names. */
export function Label({ children, inset = false }: { children: ReactNode; inset?: boolean }) {
  const palette = usePalette();
  return <Text style={[styles.label, inset && styles.inset, { color: palette.foreground.secondary }]}>{children}</Text>;
}

/** A section's title over its cards, level with their edges. */
export function Heading({ children }: { children: ReactNode }) {
  const palette = usePalette();
  return (
    <Text accessibilityRole="header" style={[styles.heading, { color: palette.foreground.primary }]}>
      {children}
    </Text>
  );
}

const styles = StyleSheet.create({
  label: {
    fontSize: 15,
    fontWeight: '500',
  },
  inset: {
    paddingHorizontal: space.l,
  },
  heading: {
    fontFamily: fonts.brand,
    fontWeight: '500',
    fontSize: 20,
    letterSpacing: -0.2,
  },
});
