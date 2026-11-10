import { useEffect } from 'react';
import { type StyleProp, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { Sparkline } from '@/charts/sparkline';
import { Card } from '@/components/card';
import { fonts, space } from '@/theme/tokens';
import { usePalette } from '@/theme/use-palette';

type Props = {
  label: string;
  value: string;
  values?: number[];
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  loading?: boolean;
};

/** A figure with its trend, as a tile nested on the usage card. */
export function MetricCard({ label, value, values, onPress, style, loading }: Props) {
  const palette = usePalette();
  // The number fades in as the trend sweeps in below it.
  const shown = useSharedValue(loading ? 0 : 1);
  useEffect(() => {
    shown.value = loading ? 0 : withTiming(1, { duration: 400 });
  }, [loading, shown]);
  const fade = useAnimatedStyle(() => ({ opacity: shown.value }));
  // Always set, never cleared, so a card that loads again (another organization) can't keep its last number.
  const spoken = `${label}: ${loading ? 'Loading' : value.trim() || 'No data'}`;
  return (
    <Card nested style={[styles.card, style]} label={spoken} onPress={onPress}>
      {/* An inert card isn't an accessibility element, so the text speaks the same label as a pressable one. */}
      <View style={styles.text} accessible={onPress === undefined} accessibilityLabel={spoken}>
        <Text style={[styles.label, { color: palette.foreground.secondary }]} numberOfLines={1}>
          {label}
        </Text>
        <Animated.Text
          style={[styles.value, { color: palette.foreground.primary }, fade]}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.7}>
          {value}
        </Animated.Text>
      </View>
      {/* Blank until there's a trend, so the card keeps its height. */}
      <View style={styles.trend}>
        <Sparkline values={values ?? []} height={28} loading={loading} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    flexBasis: 0,
    padding: space.m,
  },
  text: {
    gap: space.xxs,
  },
  label: {
    fontSize: 14,
    fontWeight: '500',
  },
  value: {
    fontFamily: fonts.brand,
    fontWeight: '500',
    fontSize: 22,
    letterSpacing: -0.4,
  },
  trend: {
    marginTop: space.s,
  },
});
