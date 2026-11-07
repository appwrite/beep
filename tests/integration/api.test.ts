import { countMonitors, muteMonitor } from '@/alerts/api';
import { listOrganizations } from '@/organizations/api';
import { loadPrefs, savePrefs } from '@/settings/prefs';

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
  it('counts them from the organization’s monitors, asking for a single row', async () => {
    const calls = fakeServer((call) =>
      call.path === '/organizations/acme/monitors' ? { body: { total: 4, monitors: [{ $id: 'budget' }] } } : undefined,
    );

    await expect(countMonitors('acme')).resolves.toBe(4);
    expect(calls).toEqual([expect.objectContaining({ method: 'GET', path: '/organizations/acme/monitors' })]);
    expect(decodeURIComponent(calls[0].search)).toContain('"method":"limit","values":[1]');
  });
});

describe('prefs', () => {
  const beep = { mutedOrganizationIds: ['acme'], mutedProjectIds: [], resolved: false };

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

    await expect(loadPrefs()).resolves.toEqual({ mutedOrganizationIds: [], mutedProjectIds: [], resolved: true });
  });
});
