import { Image } from 'expo-image';
import { StyleSheet, Text, View } from 'react-native';

import { fonts, pink } from '@/theme/tokens';
import { usePalette } from '@/theme/use-palette';

/** The Appwrite mark beside `beep_`, sub-product style: Aeonik Pro with the pink underscore. */
export function Wordmark({ size = 28 }: { size?: number }) {
  const palette = usePalette();
  return (
    <View style={styles.row} accessibilityRole="header" accessibilityLabel="Appwrite Beep">
      <Image
        source={require('@/assets/brand/logomark.svg')}
        style={{ width: size * 1.14, height: size }}
        contentFit="contain"
      />
      <Text style={[styles.text, { fontSize: size * 1.1, color: palette.foreground.primary }]}>
        beep<Text style={{ color: pink[500] }}>_</Text>
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  text: {
    fontFamily: fonts.brand,
    fontWeight: '500',
    letterSpacing: -0.5,
  },
});
