import type { Alert } from '@/alerts/model';
import { formatUntil } from '@/settings/snooze';
import { recentAlerts } from '@/settings/snooze-card';

jest.mock('expo-notifications', () => ({}));

describe('recentAlerts', () => {
  const now = Date.parse('2026-11-15T12:00:00.000Z');
  const at = (id: string, minutesAgo: number) =>
    ({ $id: id, $createdAt: new Date(now - minutesAgo * 60_000).toISOString() }) as Alert;

  it('keeps the alerts that started in the last 30 minutes, newest first', () => {
    const alerts = [at('old', 45), at('a', 20), at('b', 2), at('edge', 30)];
    expect(recentAlerts(alerts, now).map((alert) => alert.$id)).toEqual(['b', 'a']);
  });
});

describe('formatUntil', () => {
  it('names the day only when the snooze ends after today', () => {
    const now = new Date(2026, 10, 15, 12, 0);
    expect(formatUntil(new Date(2026, 10, 15, 15, 45), now)).toBe('3:45 PM');
    expect(formatUntil(new Date(2026, 10, 16, 9, 0), now)).toBe('tomorrow 9:00 AM');
  });
});
