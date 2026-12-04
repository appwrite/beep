import { SymbolView } from 'expo-symbols';
import { Pressable, type StyleProp, StyleSheet, Text, TextInput, View, type ViewStyle } from 'react-native';

import { radius, space } from '@/theme/tokens';
import { usePalette } from '@/theme/use-palette';

type Props = {
  search: string;
  onSearch: (search: string) => void;
  placeholder: string;
  /** How many filters are on, shown on the button. */
  active: number;
  onFilters: () => void;
  style?: StyleProp<ViewStyle>;
};

/**
 * Search and the Filters button every list shares. Filters change only in their sheet, so the list itself shows no
 * chips or tokens: the count on the button says some are on.
 */
export function FilterBar({ search, onSearch, placeholder, active, onFilters, style }: Props) {
  const palette = usePalette();
  return (
    <View style={[styles.bar, style]}>
      <View style={[styles.search, { backgroundColor: palette.background.tertiary }]}>
        <SymbolView
          name={{ ios: 'magnifyingglass', android: 'search' }}
          size={16}
          tintColor={palette.foreground.tertiary}
        />
        <TextInput
          value={search}
          onChangeText={onSearch}
          placeholder={placeholder}
          accessibilityLabel={placeholder}
          placeholderTextColor={palette.foreground.tertiary}
          selectionColor={palette.foreground.accent}
          autoCapitalize="none"
          autoCorrect={false}
          clearButtonMode="while-editing"
          returnKeyType="search"
          style={[styles.input, { color: palette.foreground.primary }]}
        />
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={active > 0 ? `Filters, ${active} on` : 'Filters'}
        onPress={onFilters}
        style={({ pressed }) => [
          styles.button,
          {
            backgroundColor: pressed ? palette.surface.raised : palette.surface.card,
            borderColor: palette.border.strong,
          },
        ]}>
        {/* The count takes the icon's place rather than adding to the button, so turning a filter on or off doesn't
            resize the button and the search field beside it. */}
        <View style={styles.slot}>
          {active > 0 ? (
            <View style={[styles.count, { backgroundColor: palette.foreground.primary }]}>
              <Text style={[styles.number, { color: palette.background.default }]}>{active}</Text>
            </View>
          ) : (
            <SymbolView
              name={{ ios: 'line.3.horizontal.decrease', android: 'filter_list' }}
              size={16}
              tintColor={palette.foreground.primary}
            />
          )}
        </View>
        <Text style={[styles.label, { color: palette.foreground.primary }]}>Filters</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    gap: space.s,
    paddingHorizontal: space.l,
  },
  search: {
    flex: 1,
    minWidth: 0,
    height: 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.s,
    paddingHorizontal: space.m,
    borderRadius: radius.m,
    borderCurve: 'continuous',
  },
  input: {
    flex: 1,
    minWidth: 0,
    fontSize: 16,
    paddingVertical: 0,
  },
  button: {
    flexShrink: 0,
    height: 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    paddingHorizontal: space.m,
    borderRadius: radius.m,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
  },
  label: {
    fontSize: 15,
    fontWeight: '500',
  },
  slot: {
    minWidth: 18,
    height: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  count: {
    minWidth: 18,
    height: 18,
    paddingHorizontal: space.xxs,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  number: {
    fontSize: 12,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
});
