import { useEffect } from 'react';
import { type StyleProp, StyleSheet, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { Sparkline } from '@/charts/sparkline';
import { Card } from '@/components/card';
import { Label } from '@/components/label';
import { fonts } from '@/theme/tokens';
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
  return (
    <Card style={[styles.card, style]} label={`${label}: ${value}`} onPress={onPress}>
      <Label>{label}</Label>
      <Animated.Text
        style={[styles.value, { color: palette.foreground.primary }, fade]}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.7}>
        {value}
      </Animated.Text>
      {/* Blank until there's a trend, so the card keeps its height. */}
      <Sparkline values={values ?? []} height={sparkline} loading={loading} />
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
  },
  value: {
    fontFamily: fonts.brand,
    fontWeight: '500',
    fontSize: 24,
    letterSpacing: -0.3,
  },
});
