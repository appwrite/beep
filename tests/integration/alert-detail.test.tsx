import { fireEvent, render, screen } from '@testing-library/react-native';
import { useLocalSearchParams } from 'expo-router';

import { markAlertsRead } from '@/alerts/reads';
import AlertDetail from '@/app/(app)/(tabs)/alerts/[id]';

import { alert } from '../support/alert';
import { Queries } from '../support/queries';
import { fakeServer } from '../support/server';

jest.mock('expo-router', () => {
  const Title = () => null;
  return { Stack: { Title }, useLocalSearchParams: jest.fn() };
});

// The chart draws on Skia and Reanimated, which need the native app.
jest.mock('@/alerts/history', () => ({ AlertHistory: () => null }));
jest.mock('@/alerts/reads', () => ({ markAlertsRead: jest.fn(async () => undefined) }));

jest.mock('@/auth/session', () => ({ useSession: () => ({ user: { $id: 'user-1', name: 'Ada' } }) }));

jest.mock('@/organizations/context', () => ({
  useOrganization: () => ({
    organization: { $id: 'acme', name: 'Acme Inc' },
    organizations: [{ $id: 'acme', name: 'Acme Inc' }],
    select: jest.fn(),
  }),
}));

const inMinutes = (count: number) => new Date(Date.now() + count * 60_000).toISOString();

const onCall = {
  $id: 'on-call',
  $createdAt: '2026-11-01T09:00:00.000+00:00',
  $updatedAt: '2026-11-01T09:00:00.000+00:00',
  name: 'On-call',
  steps: [
    { delay: 0, roles: ['developer'], userIds: [] },
    { delay: 600, roles: [], userIds: ['grace'] },
  ],
  repeat: 0,
};

/** Cloud with escalations, keeping the alert's state the way the server does across reads and acknowledgements. */
function serveEscalating(fields: Parameters<typeof alert>[0]) {
  jest.mocked(useLocalSearchParams).mockReturnValue({ id: 'alert-1' });
  let current = alert({
    acknowledgedAt: null,
    acknowledgedBy: '',
    acknowledgedByName: '',
    escalationId: 'on-call',
    escalationStep: 1,
    escalationRound: 0,
    escalatesAt: inMinutes(6),
    ...fields,
  });
  const calls = fakeServer((call) => {
    if (call.path === '/organization/escalations') {
      return { body: { total: 1, escalations: [onCall] } };
    }
    // The steps name the people they notified, so the screen waits for the members too.
    if (call.path === '/teams/acme/memberships') {
      return { body: { memberships: [] } };
    }
    if (call.path !== '/organizations/acme/alerts/alert-1') {
      return undefined;
    }
    if (call.method === 'PATCH') {
      const on = (call.body as { acknowledged: boolean }).acknowledged;
      // Acknowledging stops the escalation; undoing it makes the next step due its delay from now.
      current = on
        ? { ...current, acknowledgedAt: new Date().toISOString(), acknowledgedByName: 'Ada', escalatesAt: null }
        : { ...current, acknowledgedAt: null, acknowledgedByName: '', escalatesAt: inMinutes(10) };
    }
    return { body: current };
  });
  return calls;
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
    // A resolved alert can't be acknowledged, so opening it is what reads it in the Console inbox.
    expect(markAlertsRead).toHaveBeenCalledWith('user-1', ['alert-1']);
  });

  it('acknowledges a firing alert for the team, and undoes it', async () => {
    jest.mocked(useLocalSearchParams).mockReturnValue({ id: 'alert-1' });
    let current = alert({ acknowledgedAt: null, acknowledgedBy: '', acknowledgedByName: '' });
    const calls = fakeServer((call) => {
      if (call.path !== '/organizations/acme/alerts/alert-1') {
        return undefined;
      }
      if (call.method === 'PATCH') {
        const on = (call.body as { acknowledged: boolean }).acknowledged;
        current = alert(
          on
            ? { acknowledgedAt: new Date().toISOString(), acknowledgedBy: 'user-1', acknowledgedByName: 'Ada' }
            : { acknowledgedAt: null, acknowledgedBy: '', acknowledgedByName: '' },
        );
      }
      return { body: current };
    });

    await render(<AlertDetail />, { wrapper: Queries });

    await fireEvent.press(await screen.findByText('Acknowledge'));
    expect(await screen.findByText('Acknowledged by Ada · just now')).toBeTruthy();
    await fireEvent.press(screen.getByText('Undo'));
    expect(await screen.findByText('Acknowledge')).toBeTruthy();
    expect(calls.filter((call) => call.method === 'PATCH').map((call) => call.body)).toEqual([
      { acknowledged: true },
      { acknowledged: false },
    ]);
  });

  it('says when the escalation notifies next, and stops and resumes it with the acknowledgement', async () => {
    const calls = serveEscalating({});

    await render(<AlertDetail />, { wrapper: Queries });

    expect(await screen.findByText('Step 1 of 2')).toBeTruthy();
    expect(screen.getByText('Next notification')).toBeTruthy();
    expect(screen.getByText(/, in [56] min$/)).toBeTruthy();
    expect(screen.getByText('Step 2 · grace')).toBeTruthy();
    expect(screen.getByText('Acknowledging stops the escalation, so no more steps are notified.')).toBeTruthy();

    await fireEvent.press(screen.getByText('Acknowledge'));
    expect(await screen.findByText('Stopped, acknowledged')).toBeTruthy();
    expect(await screen.findByText('Undo resumes the escalation: step 2 is notified 10 minutes later.')).toBeTruthy();

    await fireEvent.press(screen.getByText('Undo'));
    expect(await screen.findByText('Next notification')).toBeTruthy();
    expect(await screen.findByText(/, in (9|10) min$/)).toBeTruthy();

    // Each change reads the alert fresh before it, and back from the server after, which owns the escalation's timing.
    const methods = calls
      .filter((call) => call.path === '/organizations/acme/alerts/alert-1')
      .map((call) => call.method);
    expect(methods).toEqual(['GET', 'GET', 'PATCH', 'GET', 'GET', 'PATCH', 'GET']);
    expect(calls.find((call) => call.path === '/organization/escalations')?.headers).toMatchObject({
      'x-appwrite-organization': 'acme',
    });
  });

  // None of these has a next time: an empty `escalatesAt` alone doesn't mean someone acknowledged the alert.
  it('reads an acknowledged escalation as stopped by the acknowledgement', async () => {
    serveEscalating({ escalatesAt: null, acknowledgedAt: '2026-11-04T13:05:00.000+00:00', acknowledgedByName: 'Ada' });

    await render(<AlertDetail />, { wrapper: Queries });

    expect(await screen.findByText('Stopped, acknowledged')).toBeTruthy();
  });

  it('reads a resolved alert’s escalation as stopped by resolving', async () => {
    serveEscalating({ escalatesAt: null, status: 'resolved', resolvedAt: '2026-11-04T13:09:00.000+00:00' });

    await render(<AlertDetail />, { wrapper: Queries });

    expect(await screen.findByText('Stopped, resolved')).toBeTruthy();
  });

  it('reads a firing alert with nothing due and nobody on it as every step notified', async () => {
    serveEscalating({ escalatesAt: null, escalationStep: 2 });

    await render(<AlertDetail />, { wrapper: Queries });

    expect(await screen.findByText('All steps notified')).toBeTruthy();
    expect(await screen.findByText('Step 2 of 2')).toBeTruthy();
    expect(screen.queryByText('Stopped, acknowledged')).toBeNull();
    expect(screen.queryByText(/Acknowledging stops/)).toBeNull();
  });

  it('counts rounds as the console does', async () => {
    serveEscalating({ escalationStep: 0, escalationRound: 1 });

    await render(<AlertDetail />, { wrapper: Queries });

    expect(await screen.findByText('No step notified yet · round 2')).toBeTruthy();
  });

  it('still shows an escalating alert where the escalations can’t be read', async () => {
    jest.mocked(useLocalSearchParams).mockReturnValue({ id: 'alert-1' });
    fakeServer((call) => {
      if (call.path === '/organization/escalations') {
        return { status: 404, body: { message: 'Route not found.', code: 404, type: 'general_route_not_found' } };
      }
      if (call.path === '/teams/acme/memberships') {
        return { body: { memberships: [] } };
      }
      return call.path === '/organizations/acme/alerts/alert-1'
        ? {
            body: alert({
              acknowledgedAt: null,
              escalationId: 'on-call',
              escalationStep: 1,
              escalatesAt: inMinutes(6),
            }),
          }
        : undefined;
    });

    await render(<AlertDetail />, { wrapper: Queries });

    expect(await screen.findByText('Step 1')).toBeTruthy();
    // The section's title, and the policy's name read as just that.
    expect(screen.getAllByText('Escalation')).toHaveLength(2);
    expect(screen.getByText('Acknowledge')).toBeTruthy();
  });

  it('shows no escalation for an alert from a server without escalations', async () => {
    const calls = serve({ acknowledgedAt: null });

    await render(<AlertDetail />, { wrapper: Queries });

    expect(await screen.findByText('Acknowledge')).toBeTruthy();
    expect(screen.queryByText('Escalation')).toBeNull();
    expect(screen.queryByText(/Acknowledging stops/)).toBeNull();
    expect(calls.some((call) => call.path === '/organization/escalations')).toBe(false);
    expect(calls.some((call) => call.path === '/teams/acme/memberships')).toBe(false);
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
    const probe = { type: 'http' as const, metric: null, comparator: null, threshold: 0, value: 412, peak: 1840 };
    fakeServer((call) => {
      if (call.path === '/organizations/acme/alerts/alert-1') {
        return { body: alert({ ...probe, result: 'status_mismatch' }) };
      }
      if (call.path === '/organizations/acme/monitors') {
        const monitor = {
          $id: 'monitor-1',
          projectId: 'project-1',
          type: 'http',
          enabled: true,
          rules: [],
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

  it('describes a probe’s check from its rules, and picks the monitor of the alert’s project', async () => {
    jest.mocked(useLocalSearchParams).mockReturnValue({ id: 'alert-1' });
    const fired = { type: 'http' as const, projectId: 'project-1', rules: [], value: 412, peak: 1840, latency: 412 };
    const check = (projectId: string, url: string, rules: string[]) => ({
      $id: 'monitor-1',
      projectId,
      type: 'http',
      enabled: true,
      rules,
      url,
      method: 'GET',
      tlsMode: null,
      interval: 60,
      result: 'rule_matched',
    });
    fakeServer((call) => {
      if (call.path === '/organizations/acme/alerts/alert-1') {
        const { metric, comparator, threshold, ...reply } = alert({ ...fired, result: 'rule_matched' });
        return { body: reply };
      }
      if (call.path === '/organizations/acme/monitors') {
        const monitors = [
          check('project-2', 'https://other.example.com', []),
          check('project-1', 'https://example.com/health', [
            '{"method":"or","values":[{"method":"notBetween","attribute":"statusCode","values":[200,299]},{"method":"greaterThan","attribute":"latency","values":[2000]}]}',
          ]),
        ];
        return { body: { total: monitors.length, monitors } };
      }
      return undefined;
    });

    await render(<AlertDetail />, { wrapper: Queries });

    expect(await screen.findByText('GET https://example.com/health')).toBeTruthy();
    expect(screen.getByText('Status outside 200–299 or Latency > 2 s')).toBeTruthy();
    expect(screen.queryByText('Any 2xx')).toBeNull();
    expect(screen.queryByText(/null|undefined|NaN/)).toBeNull();
  });

  it('shows the error when the alert can’t load', async () => {
    jest.mocked(useLocalSearchParams).mockReturnValue({ id: 'missing' });
    fakeServer(() => undefined);

    await render(<AlertDetail />, { wrapper: Queries });

    expect(await screen.findByText('Not found')).toBeTruthy();
  });
});
