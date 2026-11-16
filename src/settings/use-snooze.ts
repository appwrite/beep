import { useEffect, useState } from 'react';

import { track } from '@/analytics/tracker';
import { useOrganization } from '@/organizations/context';
import { everyOrganization, type Snooze, snoozeOf, withoutSnooze, withSnooze } from '@/settings/prefs';
import { cancelReminder, scheduleReminder } from '@/settings/snooze';
import { usePrefs } from '@/settings/use-prefs';

/**
 * The snooze on the selected organization's pushes, and the ways to start and end one. It rerenders when the
 * snooze runs out, so nothing keeps saying "snoozed" after the pushes are back.
 */
export function useSnooze() {
  const { organization } = useOrganization();
  const { prefs, update } = usePrefs();
  const [now, setNow] = useState(() => new Date());
  const organizationId = organization?.$id ?? '';
  const snooze: Snooze | null = prefs === null || organizationId === '' ? null : snoozeOf(prefs, organizationId, now);

  const until = snooze?.until.getTime();
  useEffect(() => {
    if (until === undefined) {
      return;
    }
    const timer = setTimeout(() => setNow(new Date()), Math.max(until - Date.now(), 0) + 500);
    return () => clearTimeout(timer);
  }, [until]);

  /** Snoozes this organization, or every one, for `minutes`. */
  async function start(everywhere: boolean, minutes: number): Promise<void> {
    const key = everywhere ? everyOrganization : organizationId;
    const end = new Date(Date.now() + minutes * 60_000);
    setNow(new Date());
    // Nothing to remind about, or count, if the server never got the snooze.
    if (!(await update((current) => withSnooze(current, key, end)))) {
      return;
    }
    scheduleReminder(key, everywhere ? 'all organizations' : (organization?.name ?? 'this organization'), end).catch(
      (error: Error) => console.warn('Snooze reminder failed:', error.message),
    );
    track('alerts_snoozed', { props: { minutes: String(minutes), scope: everywhere ? 'all' : 'organization' } });
  }

  /** Brings this organization's pushes back, ending a snooze of every organization too. */
  async function resume(): Promise<void> {
    setNow(new Date());
    if (!(await update((current) => withoutSnooze(current, organizationId)))) {
      return;
    }
    await Promise.all([cancelReminder(organizationId), cancelReminder(everyOrganization)]);
    track('alerts_resumed');
  }

  return { organization, snooze, start, resume, ready: prefs !== null };
}
