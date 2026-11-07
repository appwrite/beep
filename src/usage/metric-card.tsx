import { type StyleProp, StyleSheet, Text, type ViewStyle } from 'react-native';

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
};

/** A headline number with its trend. */
export function MetricCard({ label, value, values, onPress, style, sparkline }: Props) {
  const palette = usePalette();
  return (
    <Card style={[styles.card, style]} label={`${label}: ${value}`} onPress={onPress}>
      <Label>{label}</Label>
      <Text
        style={[styles.value, { color: palette.foreground.primary }]}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.7}>
        {value}
      </Text>
      {/* Blank until there's a trend, so the card keeps its height. */}
      <Sparkline values={values ?? []} height={sparkline} />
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
