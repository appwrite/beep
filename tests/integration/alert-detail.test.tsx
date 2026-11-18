import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { useLocalSearchParams } from 'expo-router';
import type { ReactNode } from 'react';

import AlertDetail from '@/app/(app)/(tabs)/alerts/[id]';

import { alert } from '../support/alert';
import { fakeServer } from '../support/server';

jest.mock('expo-router', () => {
  const Title = () => null;
  return { Stack: { Title }, useLocalSearchParams: jest.fn() };
});

// The chart draws on Skia and Reanimated, which need the native app.
jest.mock('@/alerts/history', () => ({ AlertHistory: () => null }));

jest.mock('@/auth/session', () => ({ useSession: () => ({ user: { $id: 'user-1', name: 'Ada' } }) }));

jest.mock('@/organizations/context', () => ({
  useOrganization: () => ({ organization: { $id: 'acme', name: 'Acme Inc' } }),
}));

// The screen opens on whatever the alert list already holds; here it holds nothing.
function Queries({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>;
}

function serve(fields: Parameters<typeof alert>[0]) {
  jest.mocked(useLocalSearchParams).mockReturnValue({ id: 'alert-1' });
  return fakeServer((call) =>
    call.path === '/organizations/acme/alerts/alert-1' ? { body: alert(fields) } : undefined,
  );
}

describe('alert detail', () => {
  it('shows no resolved time while the API sends null for a firing alert', async () => {
    serve({ status: 'firing', resolvedAt: null });

    await render(<AlertDetail />, { wrapper: Queries });

    expect(await screen.findByText('Egress spike')).toBeTruthy();
    expect(screen.queryByText('Resolved')).toBeNull();
    expect(screen.queryByText('Fired for')).toBeNull();
  });

  it('shows when a resolved alert resolved and how long it fired', async () => {
    serve({ status: 'resolved', resolvedAt: '2026-11-04T13:09:00.000+00:00' });

    await render(<AlertDetail />, { wrapper: Queries });

    expect(await screen.findByText('Fired for')).toBeTruthy();
    expect(screen.getAllByText('Resolved').length).toBeGreaterThan(0);
    expect(screen.getByText('9 min')).toBeTruthy();
  });

  it('acknowledges a firing alert for the team, and undoes it', async () => {
    jest.mocked(useLocalSearchParams).mockReturnValue({ id: 'alert-1' });
    const nobody = { acknowledgedAt: null, acknowledgedBy: '', acknowledgedByName: '' };
    const calls = fakeServer((call) => {
      if (call.path !== '/organizations/acme/alerts/alert-1') {
        return undefined;
      }
      const on = call.method === 'PATCH' && (call.body as { acknowledged: boolean }).acknowledged;
      return {
        body: alert(
          on
            ? { acknowledgedAt: new Date().toISOString(), acknowledgedBy: 'user-1', acknowledgedByName: 'Ada' }
            : nobody,
        ),
      };
    });

    await render(<AlertDetail />, { wrapper: Queries });

    fireEvent.press(await screen.findByText('Acknowledge'));
    expect(await screen.findByText('Acknowledged by Ada · just now')).toBeTruthy();
    fireEvent.press(screen.getByText('Undo'));
    expect(await screen.findByText('Acknowledge')).toBeTruthy();
    expect(calls.filter((call) => call.method === 'PATCH').map((call) => call.body)).toEqual([
      { acknowledged: true },
      { acknowledged: false },
    ]);
  });

  it('keeps who acknowledged a resolved alert, with nothing to press', async () => {
    serve({
      status: 'resolved',
      resolvedAt: '2026-11-04T13:09:00.000+00:00',
      acknowledgedAt: '2026-11-04T13:05:00.000+00:00',
      acknowledgedBy: '',
      acknowledgedByName: '',
    });

    await render(<AlertDetail />, { wrapper: Queries });

    expect(await screen.findByText('Acknowledged')).toBeTruthy();
    expect(screen.getByText(/^An API key, /)).toBeTruthy();
    expect(screen.queryByText('Acknowledge')).toBeNull();
    expect(screen.queryByText('Undo')).toBeNull();
  });

  it('hides acknowledging on a server without it', async () => {
    serve({});

    await render(<AlertDetail />, { wrapper: Queries });

    expect(await screen.findByText('Egress spike')).toBeTruthy();
    expect(screen.queryByText('Acknowledge')).toBeNull();
  });

  it('offers mute only when a push supplied a token', async () => {
    serve({});
    jest.mocked(useLocalSearchParams).mockReturnValue({ id: 'alert-1', token: 'push-token' });

    await render(<AlertDetail />, { wrapper: Queries });

    expect(await screen.findByText('Mute this monitor')).toBeTruthy();
  });

  it('offers to unmute when the push’s Mute button already muted the monitor', async () => {
    const calls = fakeServer((call) => {
      if (call.path === '/organizations/acme/alerts/alert-1') {
        return { body: alert({}) };
      }
      return call.path === '/console/alerts/unsubscribe' ? { status: 204, body: {} } : undefined;
    });
    jest
      .mocked(useLocalSearchParams)
      .mockReturnValue({ id: 'alert-1', token: 'push-token', organizationId: 'acme', outcome: 'muted' });

    await render(<AlertDetail />, { wrapper: Queries });
    await fireEvent.press(await screen.findByText('Unmute this monitor'));

    expect(await screen.findByText('Mute this monitor')).toBeTruthy();
    expect(calls).toContainEqual(
      expect.objectContaining({
        method: 'DELETE',
        path: '/console/alerts/unsubscribe',
        body: { token: 'push-token', scope: 'monitor' },
      }),
    );
  });

  it('shows what a probe’s check found and what it checks, with no metric or threshold', async () => {
    jest.mocked(useLocalSearchParams).mockReturnValue({ id: 'alert-1' });
    const probe = { type: 'http', metric: null, comparator: null, threshold: 0, value: 412, peak: 1840 };
    fakeServer((call) => {
      if (call.path === '/organizations/acme/alerts/alert-1') {
        return { body: alert({ ...probe, result: 'status_mismatch' }) };
      }
      if (call.path === '/organizations/acme/monitors') {
        const monitor = {
          $id: 'monitor-1',
          type: 'http',
          enabled: true,
          url: 'https://example.com/health',
          method: 'GET',
          statusCodes: [],
          interval: 60,
          timeout: 10,
          result: 'status_mismatch',
          latency: 412,
          code: 503,
          evaluatedAt: new Date(Date.now() - 2 * 60_000).toISOString(),
          certificateExpiresAt: null,
        };
        return { body: { total: 1, monitors: [monitor] } };
      }
      return undefined;
    });

    await render(<AlertDetail />, { wrapper: Queries });

    expect(await screen.findByText('GET https://example.com/health')).toBeTruthy();
    // Said once, in the reading, not again as the last check.
    expect(screen.getAllByText(/Unexpected status code/)).toHaveLength(1);
    expect(screen.getByText('HTTP 503 · 412 ms · checked 2 min ago')).toBeTruthy();
    expect(screen.getByText('Any 2xx')).toBeTruthy();
    expect(screen.queryByText(/null|undefined|NaN/)).toBeNull();
    expect(screen.queryByText(/threshold/)).toBeNull();
  });

  it('shows the error when the alert can’t load', async () => {
    jest.mocked(useLocalSearchParams).mockReturnValue({ id: 'missing' });
    fakeServer(() => undefined);

    await render(<AlertDetail />, { wrapper: Queries });

    expect(await screen.findByText('Not found')).toBeTruthy();
  });
});
