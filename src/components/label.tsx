import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { fonts, space } from '@/theme/tokens';
import { usePalette } from '@/theme/use-palette';

/** The caption over a number or a group of rows, a step quieter than what it names. */
export function Label({ children, inset = false }: { children: ReactNode; inset?: boolean }) {
  const palette = usePalette();
  return <Text style={[styles.label, inset && styles.inset, { color: palette.foreground.secondary }]}>{children}</Text>;
}

/** A section's title over its cards, level with their edges, with an optional link to where the rest of it is. */
export function Heading({
  children,
  action,
}: {
  children: ReactNode;
  action?: { title: string; onPress: () => void };
}) {
  const palette = usePalette();
  const heading = (
    <Text accessibilityRole="header" style={[styles.heading, { color: palette.foreground.primary }]}>
      {children}
    </Text>
  );
  if (action === undefined) {
    return heading;
  }
  return (
    <View style={styles.row}>
      {heading}
      <Pressable
        accessibilityRole="link"
        hitSlop={space.m}
        onPress={action.onPress}
        style={({ pressed }) => pressed && { opacity: 0.6 }}>
        <Text style={[styles.action, { color: palette.foreground.accent }]}>{action.title}</Text>
      </Pressable>
    </View>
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
  row: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
  },
  action: {
    fontSize: 15,
    fontWeight: '500',
  },
});
