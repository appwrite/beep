import { StyleSheet, Text, View } from 'react-native';

import { Card } from '@/components/card';
import { fonts, space } from '@/theme/tokens';
import { useLayout } from '@/theme/use-layout';
import { usePalette } from '@/theme/use-palette';

export type Figure = {
  label: string;
  /** Formatted, or null until it loads; a blank holds its line meanwhile. */
  value: string | null;
  /** What a screen reader says once the value is in. */
  spoken: string;
};

/** One panel of figures, value over label, rather than a card each, as the figures don't lead anywhere. */
export function Figures({ figures }: { figures: Figure[] }) {
  const palette = usePalette();
  const layout = useLayout();
  return (
    <Card style={styles.panel}>
      {figures.map((figure) => (
        <View
          key={figure.label}
          accessible
          accessibilityLabel={figure.value === null ? figure.label : figure.spoken}
          style={[styles.figure, layout.wide && styles.figureWide]}>
          <Text style={[styles.value, { color: palette.foreground.primary }]}>{figure.value ?? ' '}</Text>
          <Text style={[styles.label, { color: palette.foreground.secondary }]}>{figure.label}</Text>
        </View>
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  panel: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: space.l,
  },
  figure: {
    flexGrow: 1,
    flexBasis: '30%',
    gap: 2,
  },
  figureWide: {
    flexBasis: '15%',
  },
  value: {
    fontFamily: fonts.brand,
    fontWeight: '500',
    fontSize: 20,
  },
  label: {
    fontSize: 13,
  },
});
