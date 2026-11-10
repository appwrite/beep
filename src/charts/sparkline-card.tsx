import { StyleSheet, Text, View } from 'react-native';

import { Sparkline } from '@/charts/sparkline';
import { Card } from '@/components/card';
import { StatusPill } from '@/components/status-pill';
import { fonts, space } from '@/theme/tokens';
import { usePalette } from '@/theme/use-palette';

type Props = {
  name: string;
  detail: string;
  /** The figure the sparkline draws, as each line is scaled to its own peak. */
  value?: string;
  values?: number[];
  firing?: number;
  label?: string;
  onPress?: () => void;
  loading?: boolean;
};

/** A name, a figure and its trend. The same shape loading as loaded, so a row doesn't move anything when its data arrives. */
export function SparklineCard({ name, detail, value, values = [], firing = 0, label, onPress, loading }: Props) {
  const palette = usePalette();
  return (
    <Card label={label} onPress={onPress}>
      <View style={styles.top}>
        <Text style={[styles.name, { color: palette.foreground.primary }]} numberOfLines={1}>
          {name}
        </Text>
        <View style={styles.side}>
          {value !== undefined && <Text style={[styles.value, { color: palette.foreground.primary }]}>{value}</Text>}
          {firing > 0 && <StatusPill status="firing" />}
        </View>
      </View>
      <Text style={[styles.detail, { color: palette.foreground.secondary }]} numberOfLines={1}>
        {detail}
      </Text>
      <Sparkline values={values} height={32} loading={loading} />
    </Card>
  );
}

const styles = StyleSheet.create({
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.s,
  },
  name: {
    flexShrink: 1,
    fontFamily: fonts.brand,
    fontWeight: '500',
    fontSize: 18,
  },
  side: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.s,
  },
  value: {
    fontFamily: fonts.brand,
    fontWeight: '500',
    fontSize: 18,
    fontVariant: ['tabular-nums'],
  },
  detail: {
    fontSize: 14,
    marginBottom: space.xs,
  },
});
