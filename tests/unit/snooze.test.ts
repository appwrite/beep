import { formatUntil } from '@/settings/snooze';
import { recentPushes } from '@/settings/snooze-card';

import { alert } from '../support/alert';

jest.mock('expo-notifications', () => ({}));

describe('recentPushes', () => {
  const now = Date.parse('2026-11-15T12:00:00.000Z');
  const ago = (minutes: number) => new Date(now - minutes * 60_000).toISOString();
  const prefs = { mutedOrganizationIds: [], mutedProjectIds: [], resolved: true, snoozes: {} };
  const keys = (alerts: ReturnType<typeof alert>[], overrides = {}) =>
    recentPushes(alerts, { ...prefs, ...overrides }, 'org-1', now).map((push) => push.key);

  it('counts each firing and resolution in the last 30 minutes, newest first', () => {
    const alerts = [
      alert({ $id: 'old', $createdAt: ago(45) }),
      alert({ $id: 'edge', $createdAt: ago(30) }),
      alert({ $id: 'flap', $createdAt: ago(20), status: 'resolved', resolvedAt: ago(5) }),
      alert({ $id: 'late', $createdAt: ago(90), status: 'resolved', resolvedAt: ago(10) }),
      alert({ $id: 'new', $createdAt: ago(2) }),
    ];
    expect(keys(alerts)).toEqual(['new:firing', 'flap:resolved', 'late:resolved', 'flap:firing']);
  });

  it('leaves out what never reached the phone', () => {
    const flap = alert({ $id: 'flap', $createdAt: ago(20), status: 'resolved', resolvedAt: ago(5) });
    const quiet = alert({ $id: 'quiet', $createdAt: ago(3), notifications: 0 });
    expect(keys([flap, quiet])).toEqual(['flap:resolved', 'flap:firing']);
    expect(keys([flap], { resolved: false })).toEqual(['flap:firing']);
    expect(keys([flap], { mutedProjectIds: ['project-1'] })).toEqual([]);
    expect(keys([flap], { mutedOrganizationIds: ['org-1'] })).toEqual([]);
  });
});

describe('formatUntil', () => {
  it('names the day only when the snooze ends after today', () => {
    const now = new Date(2026, 10, 15, 12, 0);
    expect(formatUntil(new Date(2026, 10, 15, 15, 45), now)).toBe('3:45 PM');
    expect(formatUntil(new Date(2026, 10, 16, 9, 0), now)).toBe('tomorrow 9:00 AM');
  });
});
