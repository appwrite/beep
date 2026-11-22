import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import regular from 'expo-symbols/androidWeights/regular';
import { Children, Fragment, type ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { radius, space } from '@/theme/tokens';
import { usePalette } from '@/theme/use-palette';

/** An inset grouped list section, as in iOS Settings. */
export function Section({ title, footer, children }: { title?: string; footer?: string; children: ReactNode }) {
  const palette = usePalette();
  const rows = Children.toArray(children);
  return (
    <View style={styles.section}>
      {title !== undefined && <Text style={[styles.title, { color: palette.foreground.secondary }]}>{title}</Text>}
      <View style={[styles.card, { backgroundColor: palette.surface.card, borderColor: palette.surface.edge }]}>
        {rows.map((row, index) => (
          <Fragment key={index}>
            {index > 0 && <View style={[styles.separator, { backgroundColor: palette.border.neutral }]} />}
            {row}
          </Fragment>
        ))}
      </View>
      {footer !== undefined && <Text style={[styles.footer, { color: palette.foreground.tertiary }]}>{footer}</Text>}
    </View>
  );
}

type RowProps = {
  title: string;
  subtitle?: string;
  value?: string;
  /** A control on the trailing edge, such as a Switch. */
  accessory?: ReactNode;
  onPress?: () => void;
  /** Opens the row's menu; see `ContextMenu`. */
  onLongPress?: () => void;
  destructive?: boolean;
  /** The current choice in a list of options, as the organization picker's. */
  selected?: boolean;
  /** A symbol before the title, in the accent color, for a row that acts. */
  icon?: SymbolViewProps['name'];
};

export function Row({
  title,
  subtitle,
  value,
  accessory,
  onPress,
  onLongPress,
  destructive = false,
  selected,
  icon,
}: RowProps) {
  const palette = usePalette();
  const content = (
    <View style={styles.row}>
      {icon !== undefined && <SymbolView name={icon} size={20} tintColor={palette.foreground.accent} />}
      <View style={styles.text}>
        <Text style={[styles.rowTitle, { color: destructive ? palette.foreground.error : palette.foreground.primary }]}>
          {title}
        </Text>
        {subtitle !== undefined && (
          <Text style={[styles.subtitle, { color: palette.foreground.tertiary }]}>{subtitle}</Text>
        )}
      </View>
      {value !== undefined && <Text style={[styles.value, { color: palette.foreground.tertiary }]}>{value}</Text>}
      {accessory}
      {onPress !== undefined && accessory === undefined && !destructive && (
        <SymbolView
          name={{ ios: 'chevron.right', android: 'chevron_right' }}
          size={Platform.OS === 'android' ? 20 : 13}
          weight={{ ios: 'semibold', android: regular }}
          tintColor={palette.foreground.weak}
        />
      )}
    </View>
  );
  if (onPress === undefined) {
    return content;
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={selected === undefined ? undefined : { selected }}
      onPress={onPress}
      onLongPress={onLongPress}
      style={({ pressed }) => pressed && { backgroundColor: palette.overlay.pressed }}>
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: space.s,
  },
  title: {
    fontSize: 15,
    fontWeight: '500',
    paddingHorizontal: space.l,
  },
  card: {
    borderRadius: radius.l,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  separator: {
    height: StyleSheet.hairlineWidth,
    marginLeft: space.l,
  },
  footer: {
    fontSize: 13,
    lineHeight: 18,
    paddingHorizontal: space.l,
  },
  row: {
    minHeight: 50,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.m,
    paddingHorizontal: space.l,
    paddingVertical: space.m,
  },
  text: {
    flex: 1,
    gap: 2,
  },
  rowTitle: {
    fontSize: 17,
  },
  subtitle: {
    fontSize: 13,
  },
  value: {
    fontSize: 17,
  },
});
