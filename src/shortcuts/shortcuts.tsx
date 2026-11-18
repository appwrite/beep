import { useQuery } from '@tanstack/react-query';
import * as QuickActions from 'expo-quick-actions';
import { useQuickActionCallback } from 'expo-quick-actions/hooks';
import { type Href, router } from 'expo-router';
import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';

import { isUnhandled } from '@/alerts/model';
import { alertsQuery } from '@/alerts/queries';
import { track } from '@/analytics/tracker';
import { useOrganization } from '@/organizations/context';
import { formatUntil } from '@/settings/snooze';
import { useSnooze } from '@/settings/use-snooze';

/** The one length the icon's snooze offers; the snooze sheet has the others. */
export const shortcutSnooze = { minutes: 60, title: 'Snooze for 1 hour' };

type Shortcut = { id: string; title: string; subtitle?: string; ios: string; android: string; href?: Href };

/**
 * What a long press on the app icon offers, kept up to date while signed in: the firing alerts, a snooze of the
 * selected organization or the way to end one, the projects and what's new. Signing out clears them.
 */
export function Shortcuts() {
  const { organization } = useOrganization();
  const { snooze, start, resume, ready } = useSnooze();
  const alerts = useQuery(alertsQuery(organization?.$id ?? null));
  const firing = (alerts.data ?? []).filter(isUnhandled).length;
  const pending = useRef<string | null>(null);

  const until = snooze === null ? null : formatUntil(snooze.until);
  useEffect(() => {
    const shortcuts: Shortcut[] = [
      {
        id: 'alerts',
        title: 'Firing alerts',
        subtitle: alerts.data === undefined ? undefined : firing === 0 ? 'Nothing firing' : `${firing} firing`,
        ios: 'symbol:bell.badge',
        android: 'shortcut_alerts',
        href: '/alerts',
      },
      until === null
        ? { id: 'snooze', title: shortcutSnooze.title, ios: 'symbol:moon.zzz', android: 'shortcut_snooze' }
        : {
            id: 'resume',
            title: 'Resume notifications',
            subtitle: `Snoozed until ${until}`,
            ios: 'symbol:bell',
            android: 'shortcut_resume',
          },
      {
        id: 'projects',
        title: 'Projects',
        ios: 'symbol:square.stack.3d.up',
        android: 'shortcut_projects',
        href: '/projects',
      },
      { id: 'updates', title: 'What’s new', ios: 'symbol:newspaper', android: 'shortcut_updates', href: '/updates' },
    ];
    QuickActions.setItems(
      shortcuts.map(({ id, title, subtitle, ios, android, href }) => ({
        id,
        title,
        subtitle,
        icon: Platform.OS === 'ios' ? ios : android,
        params: href === undefined ? {} : { href: String(href) },
      })),
    ).catch((error: Error) => console.warn('Shortcuts failed:', error.message));
  }, [firing, alerts.data, until]);

  useEffect(() => () => void QuickActions.setItems([]).catch(() => undefined), []);

  /** Snoozes or resumes the selected organization, then shows Home, which says which. */
  function toggleSnooze(id: string) {
    if (router.canDismiss()) {
      router.dismissAll();
    }
    router.navigate('/');
    if (id === 'snooze') {
      start(false, shortcutSnooze.minutes);
    } else if (id === 'resume') {
      resume();
    }
  }

  useQuickActionCallback((action) => {
    track('shortcut_used', { props: { shortcut: action.id } });
    const href = action.params?.href;
    if (typeof href === 'string' && href !== '') {
      if (router.canDismiss()) {
        router.dismissAll();
      }
      // A shortcut to a detail opens it over its tab's list, like a push.
      router.navigate(href as Href, { withAnchor: true });
    } else if (ready && organization !== null) {
      toggleSnooze(action.id);
    } else {
      pending.current = action.id;
    }
  });

  // A snooze or resume pressed as the app launched runs once the settings and organization have loaded.
  useEffect(() => {
    const id = pending.current;
    if (id !== null && ready && organization !== null) {
      pending.current = null;
      toggleSnooze(id);
    }
  });

  return null;
}
