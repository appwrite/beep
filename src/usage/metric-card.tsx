import { useEffect } from 'react';
import { type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { Sparkline } from '@/charts/sparkline';
import { Card } from '@/components/card';
import { Label } from '@/components/label';
import { fonts, space } from '@/theme/tokens';
import { usePalette } from '@/theme/use-palette';

type Props = {
  label: string;
  value: string;
  values?: number[];
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  sparkline?: number;
  loading?: boolean;
};

/** A headline number with its trend. */
export function MetricCard({ label, value, values, onPress, style, sparkline, loading }: Props) {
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
    <Card style={[styles.card, style]} label={spoken} onPress={onPress}>
      {/* An inert card isn't an accessibility element, so the text speaks the same label as a pressable one. */}
      <View style={styles.text} accessible={onPress === undefined} accessibilityLabel={spoken}>
        <Label>{label}</Label>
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
        <Sparkline values={values ?? []} height={sparkline} loading={loading} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
  },
  text: {
    gap: space.xxs,
  },
  value: {
    fontFamily: fonts.brand,
    fontWeight: '500',
    fontSize: 26,
    letterSpacing: -0.5,
  },
  trend: {
    marginTop: space.s,
  },
});
