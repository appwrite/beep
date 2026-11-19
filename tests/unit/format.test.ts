import {
  formatAgo,
  formatComparison,
  formatDay,
  formatDuration,
  formatMultiple,
  formatValue,
  metricLabel,
  outlasts,
  ratio,
} from '@/alerts/format';
import type { Monitor } from '@/alerts/model';
import {
  formatCertificate,
  formatCode,
  formatLatency,
  probeShortTarget,
  probeTarget,
  resultLabel,
} from '@/alerts/probe';

import { alert } from '../support/alert';

describe('formatValue', () => {
  it('shortens large counts', () => {
    const requests = alert({ metric: 'network.requests' });
    expect(formatValue(requests, 30)).toBe('30 requests');
    expect(formatValue(requests, 124_000)).toBe('124K requests');
  });

  it('names analytics traffic', () => {
    const pageviews = alert({ metric: 'analytics.pageviews' });
    expect(metricLabel(pageviews)).toBe('Analytics pageviews');
    expect(formatValue(pageviews, 1_200)).toBe('1.2K pageviews');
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

describe('probe alerts', () => {
  // As Cloud sends a probe monitor's alert: no metric or comparator, the check's latency as the reading.
  const probe = alert({
    type: 'http',
    metric: null,
    comparator: null,
    threshold: 0,
    value: 412,
    peak: 1840,
    result: 'connect_refused',
  });

  it('reads as what the check found, never as a comparison of nulls', () => {
    expect(formatComparison(probe)).toBe('Connection refused');
    expect(formatComparison({ ...probe, status: 'resolved' })).toBe('Connection refused');
    expect(formatComparison({ ...probe, result: null })).toBe('Check failed');
  });

  it('labels the check and formats its latency', () => {
    expect(metricLabel(probe)).toBe('HTTP check');
    expect(formatValue(probe, probe.value)).toBe('412 ms');
    expect(formatValue(probe, probe.peak)).toBe('1.84 s');
  });

  it('has no threshold to be a multiple of or a window to outlast', () => {
    expect(formatMultiple(probe)).toBeNull();
    const monitor = { window: 0 } as Monitor;
    expect(outlasts({ ...probe, $createdAt: '2026-01-01T00:00:00.000Z' }, monitor)).toBe(false);
  });

  it('names targets the way the console does', () => {
    expect(probeTarget({ type: 'http', url: 'https://example.com/health', method: '' })).toBe(
      'GET https://example.com/health',
    );
    expect(probeTarget({ type: 'dns', domain: 'example.com', record: 'MX' })).toBe('MX example.com');
    expect(probeTarget({ type: 'tcp', host: 'redis', port: 6379 })).toBe('redis:6379');
    expect(probeTarget({ type: 'usage' })).toBe('');
    // Rows drop the scheme, and the method unless it is something other than GET.
    expect(probeShortTarget({ type: 'http', url: 'https://example.com/health', method: 'GET' })).toBe(
      'example.com/health',
    );
    expect(probeShortTarget({ type: 'http', url: 'http://example.com/hooks', method: 'POST' })).toBe(
      'POST example.com/hooks',
    );
    expect(probeShortTarget({ type: 'tcp', host: 'redis', port: 6379 })).toBe('redis:6379');
  });

  it('words results, codes and certificates', () => {
    expect(resultLabel('target_denied')).toBe('Target is in a denied network');
    expect(formatCode('http', 503)).toBe('HTTP 503');
    expect(formatCode('smtp', 554)).toBe('Reply 554');
    expect(formatCode('dns', 3)).toBe('');
    expect(formatLatency(3)).toBe('3 ms');
    const now = new Date('2026-11-18T12:00:00.000Z');
    expect(formatCertificate('2026-11-27T13:00:00.000Z', now)).toBe('Expires in 9 days');
    expect(formatCertificate('2026-11-18T18:00:00.000Z', now)).toBe('Expires today');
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
