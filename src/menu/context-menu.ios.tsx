import { Link } from 'expo-router';
import type { SFSymbol } from 'expo-symbols';
import { cloneElement } from 'react';

import { type ContextMenuProps, isSubmenu, type MenuItem } from '@/menu/types';

/**
 * A row's long-press menu on iOS: the system context menu, over a preview of the screen the row opens. Pressing the
 * preview opens it, as tapping the row does. The link opens it on a tap too, so the row's own `onPress` is dropped
 * rather than run beside it.
 */
export function ContextMenu({ href, items, children }: ContextMenuProps) {
  return (
    <Link href={href} asChild>
      <Link.Trigger>{cloneElement(children, { onPress: undefined })}</Link.Trigger>
      <Link.Preview />
      <Link.Menu>{items.map(render)}</Link.Menu>
    </Link>
  );
}

function render(item: MenuItem) {
  const icon = item.icon.ios as SFSymbol;
  if (isSubmenu(item)) {
    return (
      <Link.Menu key={item.key} title={item.title} icon={icon}>
        {item.items.map(render)}
      </Link.Menu>
    );
  }
  return (
    <Link.MenuAction
      key={item.key}
      icon={icon}
      destructive={item.destructive}
      disabled={item.disabled}
      onPress={item.onPress}>
      {item.title}
    </Link.MenuAction>
  );
}
