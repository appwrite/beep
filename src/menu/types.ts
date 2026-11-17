import type { Href } from 'expo-router';
import type { SymbolViewProps } from 'expo-symbols';
import type { ReactElement } from 'react';

type Common = {
  /** Unique among its siblings; end-to-end flows and analytics don't read it. */
  key: string;
  title: string;
  /** An SF Symbol on iOS, a Material Symbol on Android. */
  icon: Extract<SymbolViewProps['name'], { ios?: unknown }>;
};

/** One thing a long press on a row offers. */
export type MenuAction = Common & {
  onPress: () => void;
  destructive?: boolean;
  disabled?: boolean;
};

/** A group of actions behind one item, such as how long to snooze for. */
export type Submenu = Common & { items: MenuAction[] };

export type MenuItem = MenuAction | Submenu;

export function isSubmenu(item: MenuItem): item is Submenu {
  return 'items' in item;
}

export type ContextMenuProps = {
  /** What the row opens, previewed on iOS while the menu shows. */
  href: Href;
  /** Shown above the actions on Android, where the sheet hides the row. */
  title: string;
  items: MenuItem[];
  /** The row: a pressable taking `onPress` and `onLongPress`, which the menu sets. */
  children: ReactElement<{ onPress?: () => void; onLongPress?: () => void }>;
};
