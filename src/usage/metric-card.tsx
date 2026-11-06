import { StyleSheet, Text } from 'react-native';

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
};

/** A headline number with its trend; half the width of the screen. */
export function MetricCard({ label, value, values, onPress }: Props) {
  const palette = usePalette();
  return (
    <Card style={styles.card} label={`${label}: ${value}`} onPress={onPress}>
      <Label>{label}</Label>
      <Text
        style={[styles.value, { color: palette.foreground.primary }]}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.7}>
        {value}
      </Text>
      {values !== undefined && values.length > 1 && <Sparkline values={values} />}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    flexBasis: 0,
  },
  value: {
    fontFamily: fonts.brand,
    fontWeight: '500',
    fontSize: 24,
    letterSpacing: -0.3,
  },
});
