import { days, span, totals } from '@/alerts/activity';

import { alert } from '../support/alert';

const now = new Date(2026, 10, 17, 15, 0);
const at = (daysAgo: number, hour = 12) => new Date(2026, 10, 17 - daysAgo, hour).toISOString();

describe('counting alerts into days', () => {
  it('counts each day’s alerts by severity', () => {
    const counted = days(
      [
        alert({ $createdAt: at(0), severity: 'critical', critical: true }),
        alert({ $createdAt: at(0, 9), severity: 'warning' }),
        alert({ $createdAt: at(0, 10), severity: 'warning' }),
        alert({ $createdAt: at(3), severity: 'info' }),
      ],
      now,
    );
    expect(counted).toHaveLength(span);
    expect(counted[span - 1]).toMatchObject({ fired: 3, levels: { critical: 1, error: 0, warning: 2, info: 0 } });
    expect(counted[span - 4]).toMatchObject({ fired: 1, levels: { critical: 0, error: 0, warning: 0, info: 1 } });
  });

  it('reads an alert from before severities by its critical flag', () => {
    const [today] = days(
      [alert({ $createdAt: at(0), critical: true }), alert({ $createdAt: at(0), critical: false })],
      now,
    ).slice(-1);
    expect(today.levels).toEqual({ critical: 1, error: 0, warning: 1, info: 0 });
  });

  it('leaves out alerts from before the first day', () => {
    expect(totals(days([alert({ $createdAt: at(span), severity: 'error' })], now)).error).toBe(0);
  });

  it('totals every level across the days', () => {
    const counted = days(
      [
        alert({ $createdAt: at(1), severity: 'error' }),
        alert({ $createdAt: at(5), severity: 'error' }),
        alert({ $createdAt: at(5), severity: 'critical', critical: true }),
      ],
      now,
    );
    expect(totals(counted)).toEqual({ critical: 1, error: 2, warning: 0, info: 0 });
  });
});
