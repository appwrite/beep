import { StyleSheet, Text } from 'react-native';

import { formatAgo } from '@/alerts/format';
import { space } from '@/theme/tokens';
import { usePalette } from '@/theme/use-palette';

/** How old cached data is, because the app shows the last answer while it fetches the next. */
export function Freshness({ at }: { at: number }) {
  const palette = usePalette();
  if (at === 0) {
    return null;
  }
  return (
    <Text style={[styles.text, { color: palette.foreground.tertiary }]}>
      Updated {formatAgo(new Date(at).toISOString())}
    </Text>
  );
}

const styles = StyleSheet.create({
  text: {
    fontSize: 13,
    textAlign: 'center',
    paddingVertical: space.s,
  },
});
