import { type Href, router } from 'expo-router';

import { track } from '@/analytics/tracker';
import { entitled, getCritical } from '@/critical/permission';
import { getPermission } from '@/push/device';
import { markSetUp } from '@/setup/state';

/**
 * Setup's steps, in order. Choosing what to watch and what reaches you belong to the account and follow it to every
 * device; the rest belong to this device.
 */
export type Step = 'watch' | 'alerts' | 'notifications' | 'critical' | 'check' | 'done';

const routes: Record<Step, Href> = {
  watch: '/setup/watch',
  alerts: '/setup/alerts',
  notifications: '/setup/notifications',
  critical: '/setup/critical',
  check: '/setup/check',
  done: '/setup/done',
};

/**
 * The step after `step`, leaving out what this device doesn't need: the notification ask once they're allowed, and
 * critical alerts and the test while they aren't. Critical alerts also wait for a build that can ask for them.
 */
export async function stepAfter(step: Step): Promise<Step> {
  switch (step) {
    case 'watch':
      return 'alerts';
    case 'alerts':
      return (await getPermission()) === 'granted' ? stepAfter('notifications') : 'notifications';
    case 'notifications':
      if ((await getPermission()) !== 'granted') {
        return 'done';
      }
      return entitled && (await getCritical()) === 'available' ? 'critical' : 'check';
    case 'critical':
      return 'check';
    default:
      return 'done';
  }
}

/** Opens a step in place of the current one, so leaving setup is one step back whichever step it ends on. */
export function show(step: Step): void {
  track('setup_step', { path: `/setup/${step}`, props: { step } });
  router.replace(routes[step]);
}

export async function next(step: Step): Promise<void> {
  show(await stepAfter(step));
}

/** Opens a step from outside setup, such as Home's checklist or Settings. */
export function open(step: Step): void {
  track('setup_step', { path: `/setup/${step}`, props: { step } });
  router.push(routes[step]);
}

/** Leaves setup for good on this device, finished or skipped; Home's checklist keeps whatever is left. */
export function finish(skipped: boolean): void {
  markSetUp();
  track('setup_done', { props: { skipped: String(skipped) } });
  if (router.canGoBack()) {
    router.back();
  } else {
    router.replace('/');
  }
}
