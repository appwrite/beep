import * as Haptics from 'expo-haptics';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { space } from '@/theme/tokens';
import { usePalette } from '@/theme/use-palette';

type Props = {
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
  /** What the number counts, for screen readers: `repeats`. */
  label: string;
};

/** − and + for a small count, beside the row that says what it is. */
export function Stepper({ value, min, max, onChange, label }: Props) {
  return (
    <View style={styles.row}>
      <Step text="−" label={`Fewer ${label}`} disabled={value <= min} onPress={() => onChange(value - 1)} />
      <Step text="+" label={`More ${label}`} disabled={value >= max} onPress={() => onChange(value + 1)} />
    </View>
  );
}

function Step({
  text,
  label,
  disabled,
  onPress,
}: {
  text: string;
  label: string;
  disabled: boolean;
  onPress: () => void;
}) {
  const palette = usePalette();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      hitSlop={space.xs}
      onPress={() => {
        Haptics.selectionAsync();
        onPress();
      }}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: pressed ? palette.overlay.pressed : palette.surface.raised, opacity: disabled ? 0.4 : 1 },
      ]}>
      <Text style={[styles.text, { color: palette.foreground.primary }]}>{text}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: space.s,
  },
  button: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    fontSize: 20,
    fontWeight: '500',
  },
});
