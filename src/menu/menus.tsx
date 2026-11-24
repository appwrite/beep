import { useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { Platform, Share } from 'react-native';

import { explainAcknowledgement } from '@/alerts/acknowledgement';
import { acknowledgeAlert } from '@/alerts/api';
import { type Alert, isAcknowledgeable, isAcknowledged, isBudget, projectOf } from '@/alerts/model';
import { alertsQuery, refreshAlerts } from '@/alerts/queries';
import { track } from '@/analytics/tracker';
import { openConsole } from '@/appwrite/client';
import { consoleUrl } from '@/appwrite/urls';
import { useSession } from '@/auth/session';
import type { MenuAction, MenuItem } from '@/menu/types';
import { useOrganization } from '@/organizations/context';
import type { Project } from '@/projects/api';
import { durations } from '@/settings/snooze';
import { toggle, usePrefs } from '@/settings/use-prefs';
import { useSnooze } from '@/settings/use-snooze';

/** Where the console shows an alert: its monitor for a project, billing for the budget. */
export function alertConsoleUrl(alert: Alert, organizationId: string): string {
  const project = projectOf(alert);
  return isBudget(alert) || project === ''
    ? `${consoleUrl}/organization-${organizationId}/billing`
    : `${consoleUrl}/projects/${encodeURIComponent(project)}/usage/monitors?monitor=${encodeURIComponent(alert.monitorId)}`;
}

export function projectConsoleUrl(project: Pick<Project, 'id' | 'region'>): string {
  return `${consoleUrl}/project-${project.region}-${project.id}`;
}

function used(action: string) {
  track('menu_action', { props: { action } });
}

/**
 * What a long press on an alert offers: acknowledging it for the team or taking that back, the person's own snooze and
 * project mute, and the ways out to its project, the console or a share sheet.
 */
export function useAlertMenu(alert: Alert, organizationId: string): MenuItem[] {
  const client = useQueryClient();
  const { user } = useSession();
  const { organization } = useOrganization();
  const { prefs, update } = usePrefs();
  const { snooze, start, resume } = useSnooze();
  const project = projectOf(alert);
  const items: MenuItem[] = [];

  async function acknowledge(on: boolean) {
    const key = alertsQuery(organizationId).queryKey;
    const replace = (next: Alert) =>
      client.setQueryData(key, (list) => list?.map((entry) => (entry.$id === next.$id ? next : entry)));
    replace({
      ...alert,
      acknowledgedAt: on ? new Date().toISOString() : null,
      acknowledgedBy: on ? (user?.$id ?? '') : '',
      acknowledgedByName: on ? (user?.name ?? '') : '',
    });
    try {
      replace(await acknowledgeAlert(organizationId, alert.$id, on));
      track('alert_acknowledged', { props: { acknowledged: String(on), source: 'menu' } });
      void refreshAlerts(client, organizationId);
    } catch (caught) {
      replace(alert);
      if (explainAcknowledgement(caught, alert, on)) {
        client.invalidateQueries({ queryKey: key });
      }
    }
  }

  if (alert.status === 'firing' && isAcknowledgeable(alert)) {
    items.push(
      isAcknowledged(alert)
        ? {
            key: 'unacknowledge',
            title: 'Undo acknowledgement',
            icon: { ios: 'arrow.uturn.backward', android: 'undo' },
            onPress: () => acknowledge(false),
          }
        : {
            key: 'acknowledge',
            title: 'Acknowledge',
            icon: { ios: 'checkmark.circle', android: 'check_circle' },
            onPress: () => acknowledge(true),
          },
    );
  }

  // The snooze is the selected organization's; an alert from another one, as a push can open, has none to offer.
  if (prefs !== null && organization?.$id === organizationId) {
    items.push(
      snooze === null
        ? {
            key: 'snooze',
            title: 'Snooze notifications',
            icon: { ios: 'moon.zzz', android: 'snooze' },
            items: durations.map((duration): MenuAction => ({
              key: `snooze-${duration.minutes}`,
              title: `For ${duration.label}`,
              icon: { ios: 'clock', android: 'schedule' },
              onPress: () => {
                used('snooze');
                start(false, duration.minutes);
              },
            })),
          }
        : {
            key: 'resume',
            title: 'Resume notifications',
            icon: { ios: 'bell', android: 'notifications' },
            onPress: () => {
              used('resume');
              resume();
            },
          },
    );
  }

  if (project !== '') {
    if (prefs !== null) {
      items.push(projectMute(project, prefs.mutedProjectIds.includes(project), update));
    }
    items.push({
      key: 'project',
      title: 'View project',
      icon: { ios: 'square.stack.3d.up', android: 'layers' },
      onPress: () => {
        used('view_project');
        router.navigate({ pathname: '/projects/[id]', params: { id: project } }, { withAnchor: true });
      },
    });
  }

  const link = alertConsoleUrl(alert, organizationId);
  items.push(...outward(link, alert.name));
  return items;
}

/** What a long press on a project offers: muting its pushes for the person, and the ways out to the console. */
export function useProjectMenu(project: Pick<Project, 'id' | 'region' | 'name'>): MenuItem[] {
  const { prefs, update } = usePrefs();
  const items: MenuItem[] = [];
  if (prefs !== null) {
    items.push(projectMute(project.id, prefs.mutedProjectIds.includes(project.id), update));
  }
  items.push(...outward(projectConsoleUrl(project), project.name));
  return items;
}

function projectMute(projectId: string, muted: boolean, update: ReturnType<typeof usePrefs>['update']): MenuAction {
  return {
    key: muted ? 'unmute-project' : 'mute-project',
    title: muted ? 'Unmute project' : 'Mute project',
    icon: muted ? { ios: 'bell', android: 'notifications' } : { ios: 'bell.slash', android: 'notifications_off' },
    onPress: () => {
      used(muted ? 'unmute_project' : 'mute_project');
      update((current) => ({ ...current, mutedProjectIds: toggle(current.mutedProjectIds, projectId, !muted) }));
    },
  };
}

function outward(link: string, name: string): MenuAction[] {
  return [
    {
      key: 'console',
      title: 'Open in console',
      icon: { ios: 'safari', android: 'open_in_new' },
      onPress: () => {
        used('console');
        openConsole(link);
      },
    },
    {
      key: 'share',
      title: 'Share link',
      icon: { ios: 'square.and.arrow.up', android: 'share' },
      onPress: () => {
        used('share');
        // iOS shares a URL as a link; Android only takes text.
        Share.share(Platform.OS === 'ios' ? { url: link } : { message: link, title: name }).catch(() => undefined);
      },
    },
  ];
}
