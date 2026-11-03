import type { Ref } from 'react';
import { StyleSheet, Text, TextInput, type TextInputInstance, type TextInputProps, View } from 'react-native';

import { fonts, radius, space } from '@/theme/tokens';
import { usePalette } from '@/theme/use-palette';

type Props = TextInputProps & { label: string; ref?: Ref<TextInputInstance> };

export function TextField({ label, style, ref, ...props }: Props) {
  const palette = usePalette();
  return (
    <View style={styles.field}>
      <Text style={[styles.label, { color: palette.foreground.secondary }]}>{label}</Text>
      <TextInput
        ref={ref}
        placeholderTextColor={palette.foreground.tertiary}
        selectionColor={palette.foreground.accent}
        style={[
          styles.input,
          {
            color: palette.foreground.primary,
            backgroundColor: palette.background.primary,
            borderColor: palette.border.strong,
          },
          style,
        ]}
        {...props}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    gap: space.xs,
  },
  label: {
    fontFamily: fonts.mono,
    fontSize: 12,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  input: {
    minHeight: 48,
    borderRadius: radius.m,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: space.m,
    fontSize: 17,
  },
});
