import { SymbolView } from 'expo-symbols';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { fonts, space } from '@/theme/tokens';
import { usePalette } from '@/theme/use-palette';

/**
 * Nothing firing: a calm check, how many monitors are watching, and a way into what resolved. Monitors have their own
 * tab, so this doesn't link there.
 */
export function AllClear({ monitors, onHistory }: { monitors: number | null; onHistory: () => void }) {
  const palette = usePalette();
  const watching =
    monitors === null
      ? 'Nothing firing'
      : monitors === 0
        ? 'Nothing firing · no monitors yet'
        : `Nothing firing · ${monitors} ${monitors === 1 ? 'monitor' : 'monitors'} watching`;
  return (
    <View style={styles.clear}>
      <View style={[styles.outer, { backgroundColor: palette.background.successWeak }]}>
        <View style={[styles.middle, { backgroundColor: palette.background.successWeak }]}>
          <View style={[styles.inner, { backgroundColor: palette.foreground.success }]}>
            <SymbolView
              name={{ ios: 'checkmark', android: 'check' }}
              size={26}
              weight="bold"
              tintColor={palette.background.primary}
            />
          </View>
        </View>
      </View>
      <Text accessibilityRole="header" style={[styles.title, { color: palette.foreground.primary }]}>
        All clear
      </Text>
      <Text style={[styles.detail, { color: palette.foreground.secondary }]}>{watching}</Text>
      <Pressable accessibilityRole="button" hitSlop={space.m} onPress={onHistory} style={styles.link}>
        <Text style={[styles.action, { color: palette.foreground.accent }]}>See all resolved alerts</Text>
        <SymbolView
          name={{ ios: 'chevron.right', android: 'chevron_right' }}
          size={13}
          tintColor={palette.foreground.accent}
        />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  clear: {
    alignItems: 'center',
    gap: space.xs,
    paddingHorizontal: space.xxl,
    paddingTop: 96,
  },
  outer: {
    width: 136,
    height: 136,
    borderRadius: 68,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: space.m,
  },
  middle: {
    width: 100,
    height: 100,
    borderRadius: 50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inner: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontFamily: fonts.brand,
    fontWeight: '500',
    fontSize: 22,
    letterSpacing: -0.3,
  },
  detail: {
    fontSize: 15,
    textAlign: 'center',
  },
  link: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xxs,
    paddingVertical: space.m,
  },
  action: {
    fontSize: 15,
    fontWeight: '500',
  },
});
