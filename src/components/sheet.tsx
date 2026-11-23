import type { ReactNode } from 'react';
import { Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { fonts, space } from '@/theme/tokens';
import { usePalette } from '@/theme/use-palette';

type Props = {
  visible: boolean;
  title: string;
  onCancel: () => void;
  /** Absent for a sheet that closes on a pick, such as a list of choices. */
  onDone?: () => void;
  doneDisabled?: boolean;
  doneLabel?: string;
  children: ReactNode;
};

/**
 * A task on top of a screen that keeps the screen's state, such as editing one step of a form: a page sheet on iOS,
 * a full screen on Android, with Cancel and Done in its header.
 */
export function Sheet({ visible, title, onCancel, onDone, doneDisabled = false, doneLabel = 'Done', children }: Props) {
  const palette = usePalette();
  const insets = useSafeAreaInsets();
  const ios = Platform.OS === 'ios';
  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onCancel}
      statusBarTranslucent={!ios}>
      <View style={[styles.fill, { backgroundColor: palette.background.default, paddingTop: ios ? 0 : insets.top }]}>
        <View style={styles.header}>
          <Pressable accessibilityRole="button" hitSlop={space.m} onPress={onCancel} style={styles.side}>
            <Text style={[styles.action, { color: palette.foreground.accent }]}>Cancel</Text>
          </Pressable>
          <Text style={[styles.title, { color: palette.foreground.primary }]} numberOfLines={1}>
            {title}
          </Text>
          <View style={[styles.side, styles.end]}>
            {onDone !== undefined && (
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ disabled: doneDisabled }}
                disabled={doneDisabled}
                hitSlop={space.m}
                onPress={onDone}>
                <Text
                  style={[
                    styles.action,
                    styles.strong,
                    { color: doneDisabled ? palette.foreground.weak : palette.foreground.accent },
                  ]}>
                  {doneLabel}
                </Text>
              </Pressable>
            )}
          </View>
        </View>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + space.xxl }]}>
          {children}
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 56,
    paddingHorizontal: space.l,
  },
  side: {
    width: 80,
  },
  end: {
    alignItems: 'flex-end',
  },
  title: {
    flex: 1,
    textAlign: 'center',
    fontFamily: fonts.brand,
    fontWeight: '500',
    fontSize: 17,
  },
  action: {
    fontSize: 17,
  },
  strong: {
    fontWeight: '600',
  },
  content: {
    padding: space.l,
    gap: space.xxl,
  },
});
