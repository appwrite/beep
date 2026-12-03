import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { finish } from '@/setup/flow';
import { fonts, pink, radius, space } from '@/theme/tokens';
import { useLayout } from '@/theme/use-layout';
import { usePalette } from '@/theme/use-palette';

type Props = {
  title: string;
  body: string;
  /** A symbol over the title, tinted with `tone`. */
  icon?: SymbolViewProps['name'];
  tone?: 'accent' | 'critical' | 'success';
  children?: ReactNode;
  /** The buttons, pinned under the content. */
  actions: ReactNode;
};

/** One step of setup: a title in the console's voice, what the step is for, its content and its buttons. */
export function SetupScreen({ title, body, icon, tone = 'accent', children, actions }: Props) {
  const palette = usePalette();
  const layout = useLayout();
  const insets = useSafeAreaInsets();
  const tint = {
    accent: { background: palette.background.neutralWeak, foreground: palette.foreground.accent },
    critical: { background: palette.background.errorWeak, foreground: palette.background.error },
    success: { background: palette.background.successWeak, foreground: palette.foreground.success },
  }[tone];

  return (
    <View style={[styles.screen, { backgroundColor: palette.background.default }]}>
      <View style={[styles.top, { paddingTop: insets.top + space.s }, layout.reading]}>
        <Pressable accessibilityRole="button" hitSlop={space.m} onPress={() => finish(true)}>
          <Text style={[styles.skip, { color: palette.foreground.accent }]}>Skip setup</Text>
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={[styles.content, layout.reading]}>
        {icon !== undefined && (
          <View style={[styles.badge, { backgroundColor: tint.background }]}>
            <SymbolView name={icon} size={30} tintColor={tint.foreground} />
          </View>
        )}
        <Text accessibilityRole="header" style={[styles.title, { color: palette.foreground.primary }]}>
          {title}
          <Text style={{ color: pink[500] }}>_</Text>
        </Text>
        <Text style={[styles.body, { color: palette.foreground.secondary }]}>{body}</Text>
        {children}
      </ScrollView>
      <View style={[styles.actions, { paddingBottom: insets.bottom + space.l }, layout.reading]}>{actions}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  top: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    paddingHorizontal: space.xl,
  },
  skip: {
    fontSize: 16,
    fontWeight: '500',
  },
  content: {
    padding: space.xl,
    gap: space.l,
  },
  badge: {
    width: 60,
    height: 60,
    borderRadius: radius.xl,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontFamily: fonts.brand,
    fontWeight: '500',
    fontSize: 30,
    letterSpacing: -0.4,
  },
  body: {
    fontSize: 16,
    lineHeight: 23,
  },
  actions: {
    gap: space.s,
    paddingHorizontal: space.xl,
    paddingTop: space.m,
  },
});
