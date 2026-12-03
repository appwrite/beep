import { listAlerts, listMonitors, muteMonitor } from '@/alerts/api';
import { listOrganizations } from '@/organizations/api';
import { changePrefs, loadPrefs } from '@/settings/prefs';

import { fakeServer } from '../support/server';

describe('organizations', () => {
  it('lists them from /organizations, because Cloud rejects /teams on the console project', async () => {
    const calls = fakeServer((call) => {
      if (call.path === '/teams') {
        return { status: 401, body: { message: 'For console projects, please use the organizations API.', code: 401 } };
      }
      return call.path === '/organizations' ? { body: { teams: [{ $id: 'acme', name: 'Acme Inc' }] } } : undefined;
    });

    await expect(listOrganizations()).resolves.toEqual([{ $id: 'acme', name: 'Acme Inc' }]);
    expect(calls.map((call) => call.path)).toEqual(['/organizations']);
  });
});

describe('mute', () => {
  it('unsubscribes the monitor with the token from the push', async () => {
    const calls = fakeServer((call) => (call.path === '/console/alerts/unsubscribe' ? { body: {} } : undefined));

    await muteMonitor('push-token');

    expect(calls).toEqual([
      expect.objectContaining({
        method: 'POST',
        path: '/console/alerts/unsubscribe',
        body: { token: 'push-token', scope: 'monitor' },
      }),
    ]);
  });
});

describe('monitors', () => {
  it('lists the organization’s monitors, budget ones first', async () => {
    const usage = { $id: 'bandwidth-spike', type: 'usage', resourceType: 'project' };
    const budget = { $id: 'budget-cap', type: 'budget', resourceType: 'organization' };
    const calls = fakeServer((call) =>
      call.path === '/organizations/acme/monitors' ? { body: { total: 2, monitors: [usage, budget] } } : undefined,
    );

    await expect(listMonitors('acme')).resolves.toMatchObject([budget, usage]);
    expect(calls).toEqual([expect.objectContaining({ method: 'GET', path: '/organizations/acme/monitors' })]);
    expect(decodeURIComponent(calls[0].search)).toContain('"method":"limit","values":[100]');
  });

  it('reads every page, so a monitor past the first hundred can still be opened', async () => {
    const monitors = Array.from({ length: 150 }, (_, index) => ({ $id: `monitor-${index}`, type: 'usage' }));
    const calls = fakeServer((call) =>
      call.path === '/organizations/acme/monitors'
        ? { body: { total: 150, monitors: pageOf(monitors, call) } }
        : undefined,
    );

    await expect(listMonitors('acme')).resolves.toMatchObject(monitors);
    expect(calls).toHaveLength(2);
    expect(decodeURIComponent(calls[1].search)).toContain('"method":"cursorAfter","values":["monitor-99"]');
  });
});

describe('alerts', () => {
  it('reads every firing alert and the latest hundred, so one firing from before the newest hundred still counts', async () => {
    const alerts = Array.from({ length: 150 }, (_, index) => ({
      $id: `alert-${index}`,
      $createdAt: new Date(Date.UTC(2026, 10, 1) - index * 60_000).toISOString(),
      status: index === 120 ? 'firing' : 'resolved',
      type: 'usage',
      rules: [],
      metric: 'network.outbound',
      comparator: 'greaterThan',
      threshold: 100,
    }));
    const calls = fakeServer((call) => {
      if (call.path !== '/organizations/acme/alerts') {
        return undefined;
      }
      const firing = decodeURIComponent(call.search).includes(
        '"method":"equal","attribute":"status","values":["firing"]',
      );
      const found = firing ? alerts.filter((alert) => alert.status === 'firing') : alerts;
      return { body: { total: found.length, alerts: pageOf(found, call) } };
    });

    await expect(listAlerts('acme')).resolves.toMatchObject([...alerts.slice(0, 100), alerts[120]]);
    expect(calls).toHaveLength(2);
  });

  it('reads the metric and threshold from the rules a server without them fired on', async () => {
    const rules = [
      '{"method":"equal","attribute":"resourceType","values":["buckets"]}',
      '{"method":"greaterThan","attribute":"storage","values":[5000000000]}',
    ];
    fakeServer((call) =>
      call.path === '/organizations/acme/alerts'
        ? {
            body: {
              total: 2,
              alerts: [
                {
                  $id: 'usage',
                  $createdAt: '2026-11-02',
                  status: 'firing',
                  type: 'usage',
                  resourceType: 'buckets',
                  rules,
                },
                {
                  $id: 'probe',
                  $createdAt: '2026-11-01',
                  status: 'firing',
                  type: 'http',
                  resourceType: 'project',
                  rules,
                },
              ],
            },
          }
        : undefined,
    );

    const [usage, probe] = await listAlerts('acme');

    expect(usage).toMatchObject({ metric: 'storage', comparator: 'greaterThan', threshold: 5_000_000_000 });
    expect(probe).toMatchObject({ metric: null, comparator: null, threshold: 0 });
  });
});

/** The page of `entries` a list call asks for: a hundred, after the cursor when it sends one. */
function pageOf<Entry extends { $id: string }>(entries: Entry[], call: { search: string }): Entry[] {
  const cursor = /"method":"cursorAfter","values":\["([^"]+)"\]/.exec(decodeURIComponent(call.search))?.[1];
  const start = cursor === undefined ? 0 : entries.findIndex((entry) => entry.$id === cursor) + 1;
  return entries.slice(start, start + 100);
}

describe('prefs', () => {
  const beep = {
    mutedOrganizationIds: ['acme'],
    mutedProjectIds: [],
    resolved: false,
    snoozes: { acme: '2026-11-15T18:00:00.000Z' },
  };

  it('keeps the console’s own prefs and other devices’ changes when saving', async () => {
    const calls = fakeServer((call) =>
      call.path === '/account/prefs'
        ? { body: { 'console.theme': 'dark', beep: { resolved: true, mutedProjectIds: ['billing'] } } }
        : undefined,
    );

    await changePrefs((current) => ({ ...current, ...beep, mutedProjectIds: current.mutedProjectIds }));

    const saved = calls.find((call) => call.method === 'PATCH');
    expect(saved?.body).toEqual({
      prefs: { 'console.theme': 'dark', beep: { ...beep, mutedProjectIds: ['billing'] } },
    });
  });

  it('reads malformed prefs as the defaults', async () => {
    fakeServer((call) => (call.path === '/account/prefs' ? { body: { beep: 'bad' } } : undefined));

    await expect(loadPrefs()).resolves.toEqual({
      mutedOrganizationIds: [],
      mutedProjectIds: [],
      resolved: true,
      snoozes: {},
    });
  });
});
