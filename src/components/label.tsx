import type { ReactNode } from 'react';
import { StyleSheet, Text } from 'react-native';

import { fonts, space } from '@/theme/tokens';
import { usePalette } from '@/theme/use-palette';

/** The Source Code Pro caption over a section or a number. */
export function Label({ children, inset = false }: { children: ReactNode; inset?: boolean }) {
  const palette = usePalette();
  return <Text style={[styles.label, inset && styles.inset, { color: palette.foreground.tertiary }]}>{children}</Text>;
}

const styles = StyleSheet.create({
  label: {
    fontFamily: fonts.mono,
    fontSize: 12,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  inset: {
    paddingHorizontal: space.l,
  },
});
