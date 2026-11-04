import { formatAgo, formatComparison, formatDay, formatDuration, formatValue, ratio } from '@/alerts/format';

import { alert } from '../support/alert';

describe('formatValue', () => {
  it('shortens large counts', () => {
    const requests = alert({ metric: 'network.requests' });
    expect(formatValue(requests, 30)).toBe('30 requests');
    expect(formatValue(requests, 124_000)).toBe('124K requests');
  });
});

describe('formatComparison', () => {
  it('shows the current value while firing', () => {
    expect(formatComparison(alert({ value: 150, threshold: 100 }))).toBe('150 requests > 100 requests');
  });

  it('shows the peak once resolved', () => {
    const resolved = alert({ status: 'resolved', peak: 200, threshold: 100 });
    expect(formatComparison(resolved)).toBe('peak 200 requests > 100 requests');
  });

  it('uses the comparator the monitor set', () => {
    const equal = alert({ comparator: 'greaterThanEqual', value: 30, threshold: 0 });
    expect(formatComparison(equal)).toBe('30 requests ≥ 0 requests');
  });
});

describe('ratio', () => {
  it('compares the reading with the threshold', () => {
    const entry = alert({ threshold: 100 });
    expect(ratio(entry, 50)).toBe(0.5);
    expect(ratio(entry, 500)).toBe(5);
  });

  it('survives a threshold of zero', () => {
    expect(Number.isFinite(ratio(alert({ threshold: 0 }), 30))).toBe(true);
  });
});

describe('dates', () => {
  const now = new Date(2026, 10, 4, 12);

  it('formats how long an alert fired', () => {
    expect(formatDuration('2026-11-04T13:25:00.000Z', '2026-11-04T13:34:00.000Z')).toBe('9 min');
  });

  it('formats how long ago an alert started', () => {
    expect(formatAgo('2026-11-04T11:56:00.000Z', now)).toBe('4 min ago');
  });

  it('names today', () => {
    expect(formatDay(new Date(2026, 10, 4, 11).toISOString(), now)).toBe('Today');
  });
});
