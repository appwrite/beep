import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { fonts, space } from '@/theme/tokens';
import { usePalette } from '@/theme/use-palette';

type Props = {
  state: 'loading' | 'missing' | 'failed';
  onRetry: () => void;
  onRead: () => void;
};

const copy: Record<
  Exclude<Props['state'], 'loading'>,
  { icon: SymbolViewProps['name']; title: string; detail: string }
> = {
  missing: {
    icon: { ios: 'newspaper', android: 'newspaper' },
    title: 'Update not found',
    detail: 'It may have been renamed or taken out of the changelog. Try reading it on appwrite.io.',
  },
  failed: {
    icon: { ios: 'wifi.exclamationmark', android: 'wifi_off' },
    title: 'Couldn’t load this update',
    detail: 'Check your connection and try again, or read it on appwrite.io.',
  },
};

/** Stands in for a changelog entry while it loads, or when the app can't show it. */
export function MissingUpdate({ state, onRetry, onRead }: Props) {
  const palette = usePalette();

  if (state === 'loading') {
    return (
      <View style={styles.container}>
        <ActivityIndicator color={palette.foreground.tertiary} />
        <Text style={[styles.detail, { color: palette.foreground.tertiary }]}>Loading update…</Text>
      </View>
    );
  }

  const { icon, title, detail } = copy[state];
  return (
    <View style={styles.container}>
      <View style={[styles.outer, { backgroundColor: palette.background.neutralWeak }]}>
        <View style={[styles.inner, { backgroundColor: palette.background.neutralWeak }]}>
          <SymbolView name={icon} size={30} tintColor={palette.foreground.secondary} />
        </View>
      </View>
      <Text accessibilityRole="header" style={[styles.title, { color: palette.foreground.primary }]}>
        {title}
      </Text>
      <Text style={[styles.detail, { color: palette.foreground.secondary }]}>{detail}</Text>
      <View style={styles.actions}>
        {state === 'failed' && <Button title="Try again" onPress={onRetry} />}
        <Button
          title="Read on appwrite.io"
          icon={{ ios: 'safari', android: 'open_in_new' }}
          variant={state === 'failed' ? 'secondary' : 'primary'}
          onPress={onRead}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    gap: space.xs,
    paddingHorizontal: space.l,
    paddingTop: 96,
  },
  outer: {
    width: 112,
    height: 112,
    borderRadius: 56,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: space.m,
  },
  inner: {
    width: 76,
    height: 76,
    borderRadius: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontFamily: fonts.brand,
    fontWeight: '500',
    fontSize: 22,
    letterSpacing: -0.3,
    textAlign: 'center',
  },
  detail: {
    fontSize: 15,
    lineHeight: 21,
    textAlign: 'center',
    maxWidth: 320,
  },
  actions: {
    alignSelf: 'stretch',
    gap: space.s,
    marginTop: space.l,
  },
});
