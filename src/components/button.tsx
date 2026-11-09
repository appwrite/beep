import { Image, type ImageSource } from 'expo-image';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';

import { radius, space } from '@/theme/tokens';
import { usePalette } from '@/theme/use-palette';

type Variant = 'primary' | 'secondary' | 'destructive';

type Props = {
  title: string;
  onPress: () => void;
  variant?: Variant;
  icon?: SymbolViewProps['name'];
  /** A brand mark, shown where `icon` would be. */
  image?: ImageSource;
  loading?: boolean;
  disabled?: boolean;
};

export function Button({ title, onPress, variant = 'primary', icon, image, loading = false, disabled = false }: Props) {
  const palette = usePalette();
  const background = {
    primary: palette.background.accent,
    secondary: palette.background.primary,
    destructive: palette.background.errorWeak,
  }[variant];
  const color = {
    primary: palette.foreground.onAccent,
    secondary: palette.foreground.primary,
    destructive: palette.foreground.error,
  }[variant];

  return (
    <Pressable
      accessibilityRole="button"
      // Set outright, so the spinner shown while loading never becomes the label.
      accessibilityLabel={title}
      accessibilityState={{ disabled: disabled || loading, busy: loading }}
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: background,
          borderColor: variant === 'secondary' ? palette.border.strong : background,
          opacity: disabled ? 0.5 : pressed ? 0.8 : 1,
        },
      ]}>
      {loading ? (
        <ActivityIndicator color={color} />
      ) : (
        <>
          {icon !== undefined && <SymbolView name={icon} tintColor={color} size={17} />}
          {image !== undefined && <Image source={image} style={styles.image} contentFit="contain" />}
          <Text style={[styles.title, { color }]}>{title}</Text>
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 50,
    borderRadius: radius.m,
    borderWidth: StyleSheet.hairlineWidth,
    borderCurve: 'continuous',
    paddingHorizontal: space.l,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.s,
  },
  image: {
    width: 18,
    height: 18,
  },
  title: {
    fontSize: 17,
    fontWeight: '600',
  },
});
