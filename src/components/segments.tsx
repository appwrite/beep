import { Pressable, StyleSheet, Text, View } from 'react-native';

import { space } from '@/theme/tokens';
import { usePalette } from '@/theme/use-palette';

type Props<T extends string> = {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
};

/** One of a few choices, such as a chart's range: the chosen one sits in a filled capsule. */
export function Segments<T extends string>({ options, value, onChange }: Props<T>) {
  const palette = usePalette();
  return (
    <View style={styles.row}>
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            onPress={() => onChange(option.value)}
            style={({ pressed }) => [
              styles.segment,
              {
                backgroundColor: selected ? palette.surface.raised : pressed ? palette.overlay.pressed : 'transparent',
              },
            ]}>
            {/* The bold copy, unseen, sets the width either way, so picking a segment doesn't widen it and nudge the rest. */}
            <Text
              style={[styles.label, styles.selected, styles.sizer]}
              accessibilityElementsHidden
              importantForAccessibility="no">
              {option.label}
            </Text>
            <Text
              style={[
                styles.label,
                styles.shown,
                selected && styles.selected,
                { color: selected ? palette.foreground.primary : palette.foreground.secondary },
              ]}>
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: space.xxs,
  },
  segment: {
    height: 34,
    minWidth: 52,
    paddingHorizontal: space.m,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 17,
  },
  label: {
    fontSize: 15,
    fontWeight: '500',
  },
  selected: {
    fontWeight: '600',
  },
  sizer: {
    opacity: 0,
  },
  shown: {
    position: 'absolute',
    textAlign: 'center',
  },
});
