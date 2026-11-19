import { listMonitors, muteMonitor } from '@/alerts/api';
import { listOrganizations } from '@/organizations/api';
import { loadPrefs, loadProductUpdates, savePrefs, saveProductUpdates } from '@/settings/prefs';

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

    await expect(listMonitors('acme')).resolves.toEqual([budget, usage]);
    expect(calls).toEqual([expect.objectContaining({ method: 'GET', path: '/organizations/acme/monitors' })]);
    expect(decodeURIComponent(calls[0].search)).toContain('"method":"limit","values":[100]');
  });
});

describe('prefs', () => {
  const beep = {
    mutedOrganizationIds: ['acme'],
    mutedProjectIds: [],
    resolved: false,
    snoozes: { acme: '2026-11-15T18:00:00.000Z' },
  };

  it('keeps the console’s own prefs when saving', async () => {
    const calls = fakeServer((call) =>
      call.path === '/account/prefs' ? { body: { 'console.theme': 'dark', beep: { resolved: true } } } : undefined,
    );

    await savePrefs(beep);

    const saved = calls.find((call) => call.method === 'PATCH');
    expect(saved?.body).toEqual({ prefs: { 'console.theme': 'dark', beep } });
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

describe('product update preferences', () => {
  it('defaults to on and preserves both an opt-out and incident settings across writes', async () => {
    let stored: Record<string, unknown> = { theme: 'dark' };
    fakeServer((call) => {
      if (call.path !== '/account/prefs') return undefined;
      if (call.method === 'PATCH') stored = (call.body as { prefs: Record<string, unknown> }).prefs;
      return { body: stored };
    });
    expect(await loadProductUpdates()).toBe(true);
    const incidentPrefs = await loadPrefs();
    await Promise.all([saveProductUpdates(false), savePrefs({ ...incidentPrefs, resolved: false })]);
    expect(await loadProductUpdates()).toBe(false);
    expect(stored).toMatchObject({ theme: 'dark', beep: { resolved: false } });
    await saveProductUpdates(true);
    expect(await loadProductUpdates()).toBe(true);
  });
});
