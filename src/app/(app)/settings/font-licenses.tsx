import { ScrollView, StyleSheet, Text } from 'react-native';

import notices from '@/assets/fonts/licenses.json';
import { space } from '@/theme/tokens';
import { usePalette } from '@/theme/use-palette';

export default function FontLicenses() {
  const palette = usePalette();
  const color = palette.foreground.primary;

  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content}>
      {notices.fonts.map((font) => (
        <Text key={font.family} selectable style={{ color }}>
          {font.family}
          {'\n'}
          {font.copyright}
        </Text>
      ))}
      <Text selectable style={{ color }}>
        {notices.license.join('\n\n')}
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: space.l, gap: space.l },
});
