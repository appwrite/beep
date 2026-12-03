import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { Sheet } from '@/components/sheet';
import { space } from '@/theme/tokens';
import { usePalette } from '@/theme/use-palette';

/** Each group's picked values, by the group's key. */
export type Selection = Record<string, readonly string[]>;

export type FilterOption = { value: string; label: string; color?: string };

export type FilterGroup<S extends Selection> = {
  key: keyof S & string;
  title: string;
  options: FilterOption[];
  /** One value is always picked, such as a sort order; the rest pick any number, none meaning all. */
  single?: boolean;
};

type Props<S extends Selection> = {
  visible: boolean;
  groups: FilterGroup<S>[];
  value: S;
  /** What Reset goes back to. */
  initial: S;
  /** How many results a selection would show, for the button that applies it. */
  count: (selection: S) => number;
  /** `alert` or `project`; the button pluralises it. */
  noun: string;
  onApply: (selection: S) => void;
  onClose: () => void;
};

/** How many filters differ from `initial`, for the Filters button's count. */
export function activeFilters<S extends Selection>(value: S, initial: S): number {
  return Object.keys(initial).reduce((total, key) => {
    const picked = value[key] ?? [];
    const base = initial[key] ?? [];
    const changed = picked.length !== base.length || picked.some((entry) => !base.includes(entry));
    return total + (base.length > 0 ? Number(changed) : picked.length);
  }, 0);
}

/**
 * The one place filters change, for every list: groups of options to turn on and off, Reset, and a button that says
 * how many results it would show before applying them. Cancel leaves the list as it was.
 */
export function FilterSheet<S extends Selection>({
  visible,
  groups,
  value,
  initial,
  count,
  noun,
  onApply,
  onClose,
}: Props<S>) {
  const palette = usePalette();
  const [draft, setDraft] = useState(value);
  // Each opening starts from what the list shows.
  const [open, setOpen] = useState(visible);
  if (open !== visible) {
    setOpen(visible);
    if (visible) {
      setDraft(value);
    }
  }

  const toggle = (group: FilterGroup<S>, option: string) => {
    const picked = draft[group.key] ?? [];
    const next = group.single
      ? [option]
      : picked.includes(option)
        ? picked.filter((entry) => entry !== option)
        : [...picked, option];
    setDraft({ ...draft, [group.key]: next });
  };

  const results = count(draft);
  const changed = activeFilters(draft, initial) > 0;

  return (
    <Sheet
      fit
      visible={visible}
      title="Filters"
      onCancel={onClose}
      onDone={() => setDraft(initial)}
      doneLabel="Reset"
      doneDisabled={!changed}>
      {groups
        .filter((group) => group.options.length > 0)
        .map((group) => (
          <View key={group.key} style={styles.group}>
            <Text accessibilityRole="header" style={[styles.title, { color: palette.foreground.tertiary }]}>
              {group.title}
            </Text>
            <View style={styles.options}>
              {group.options.map((option) => {
                const selected = (draft[group.key] ?? []).includes(option.value);
                return (
                  <Pressable
                    key={option.value}
                    accessibilityRole={group.single ? 'radio' : 'checkbox'}
                    accessibilityState={group.single ? { selected } : { checked: selected }}
                    accessibilityLabel={`${group.title}: ${option.label}`}
                    onPress={() => toggle(group, option.value)}
                    style={({ pressed }) => [
                      styles.option,
                      {
                        backgroundColor: selected
                          ? palette.foreground.primary
                          : pressed
                            ? palette.overlay.pressed
                            : 'transparent',
                        borderColor: selected ? palette.foreground.primary : palette.border.strong,
                      },
                    ]}>
                    {option.color !== undefined && <View style={[styles.swatch, { backgroundColor: option.color }]} />}
                    <Text
                      style={[
                        styles.label,
                        { color: selected ? palette.background.default : palette.foreground.primary },
                      ]}>
                      {option.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ))}
      <Button
        title={`Show ${results} ${noun}${results === 1 ? '' : 's'}`}
        onPress={() => {
          onApply(draft);
          onClose();
        }}
      />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  group: {
    gap: space.m,
  },
  title: {
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  options: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space.s,
  },
  option: {
    height: 36,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    paddingHorizontal: space.m,
    borderRadius: 18,
    borderWidth: 1,
  },
  swatch: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  label: {
    fontSize: 15,
    fontWeight: '500',
  },
});
