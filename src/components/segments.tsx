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
            <Text
              style={[
                styles.label,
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
});
