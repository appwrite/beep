import * as Haptics from 'expo-haptics';
import { SymbolView } from 'expo-symbols';
import { cloneElement, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { type ContextMenuProps, isSubmenu, type MenuAction, type MenuItem, type Submenu } from '@/menu/types';
import { radius, space } from '@/theme/tokens';
import { usePalette } from '@/theme/use-palette';

/**
 * A row's long-press menu on Android: a bottom sheet of its actions, under the row's name, as Google's own apps show
 * one. A submenu opens in the same sheet, with a way back.
 */
export function ContextMenu({ title, items, children }: ContextMenuProps) {
  const [open, setOpen] = useState(false);
  const [submenu, setSubmenu] = useState<Submenu | null>(null);

  function show() {
    Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Long_Press).catch(() => undefined);
    setSubmenu(null);
    setOpen(true);
  }

  function close() {
    setOpen(false);
  }

  function choose(item: MenuItem) {
    if (isSubmenu(item)) {
      setSubmenu(item);
      return;
    }
    close();
    item.onPress();
  }

  return (
    <>
      {cloneElement(children, { onLongPress: show })}
      <Modal visible={open} transparent animationType="fade" statusBarTranslucent onRequestClose={close}>
        <Sheet
          title={submenu?.title ?? title}
          items={submenu?.items ?? items}
          onBack={submenu === null ? undefined : () => setSubmenu(null)}
          onChoose={choose}
          onClose={close}
        />
      </Modal>
    </>
  );
}

type SheetProps = {
  title: string;
  items: MenuItem[];
  onBack?: () => void;
  onChoose: (item: MenuItem) => void;
  onClose: () => void;
};

function Sheet({ title, items, onBack, onChoose, onClose }: SheetProps) {
  const palette = usePalette();
  const insets = useSafeAreaInsets();
  return (
    <View style={styles.fill}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Close the menu"
        style={[StyleSheet.absoluteFill, styles.scrim]}
        onPress={onClose}
      />
      <View
        accessibilityViewIsModal
        style={[styles.sheet, { backgroundColor: palette.background.primary, paddingBottom: insets.bottom + space.m }]}>
        <View style={[styles.handle, { backgroundColor: palette.border.neutral }]} />
        <View style={styles.header}>
          {onBack !== undefined && (
            <Pressable accessibilityRole="button" accessibilityLabel="Back" hitSlop={space.m} onPress={onBack}>
              <SymbolView
                name={{ ios: 'chevron.left', android: 'arrow_back' }}
                size={22}
                tintColor={palette.foreground.secondary}
              />
            </Pressable>
          )}
          <Text style={[styles.title, { color: palette.foreground.secondary }]} numberOfLines={1}>
            {title}
          </Text>
        </View>
        <ScrollView bounces={false}>
          {items.map((item) => (
            <Item key={item.key} item={item} onPress={() => onChoose(item)} />
          ))}
        </ScrollView>
      </View>
    </View>
  );
}

function Item({ item, onPress }: { item: MenuItem; onPress: () => void }) {
  const palette = usePalette();
  const action: MenuAction | null = isSubmenu(item) ? null : item;
  const disabled = action?.disabled ?? false;
  const color = action?.destructive ? palette.foreground.error : palette.foreground.primary;
  return (
    <Pressable
      accessibilityRole="menuitem"
      accessibilityLabel={item.title}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      android_ripple={{ color: palette.surface.raised }}
      style={[styles.item, disabled && styles.disabled]}>
      <SymbolView name={item.icon} size={22} tintColor={color} />
      <Text style={[styles.label, { color }]} numberOfLines={1}>
        {item.title}
      </Text>
      {isSubmenu(item) && (
        <SymbolView
          name={{ ios: 'chevron.right', android: 'chevron_right' }}
          size={22}
          tintColor={palette.foreground.tertiary}
        />
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  scrim: {
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
  },
  sheet: {
    borderTopLeftRadius: radius.l * 1.5,
    borderTopRightRadius: radius.l * 1.5,
    paddingTop: space.s,
    maxHeight: '80%',
  },
  handle: {
    alignSelf: 'center',
    width: 32,
    height: 4,
    borderRadius: 2,
    marginBottom: space.s,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.m,
    paddingHorizontal: space.xl,
    paddingVertical: space.m,
  },
  title: {
    flex: 1,
    fontSize: 14,
    fontWeight: '500',
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.l,
    minHeight: 52,
    paddingHorizontal: space.xl,
  },
  label: {
    flex: 1,
    fontSize: 16,
  },
  disabled: {
    opacity: 0.4,
  },
});
