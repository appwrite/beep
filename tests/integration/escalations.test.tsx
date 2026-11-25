import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { router, useLocalSearchParams } from 'expo-router';
import type { ReactNode } from 'react';
import { Alert as Dialog, type AlertButton } from 'react-native';

import AssignEscalation from '@/app/(app)/escalations/assign';
import EscalationEditor from '@/app/(app)/escalations/[id]';
import Escalations from '@/app/(app)/escalations/index';
import { createEscalation, deleteEscalation, isInUse, listEscalations, updateEscalation } from '@/escalations/api';
import { escalationChanges } from '@/escalations/model';
import { escalationsQuery } from '@/escalations/queries';
import { useOrganization } from '@/organizations/context';

import { fakeServer } from '../support/server';

jest.mock('expo-router', () => {
  const Screen = () => null;
  const Toolbar = Object.assign(() => null, { Button: () => null });
  return {
    Stack: { Screen, Toolbar },
    router: { back: jest.fn(), push: jest.fn() },
    useLocalSearchParams: jest.fn(),
  };
});

jest.mock('@/organizations/context', () => ({ useOrganization: jest.fn() }));

const organizations = [
  { $id: 'acme', name: 'Acme Inc' },
  { $id: 'personal', name: 'Personal projects' },
];

function selectOrganization(organizationId: string) {
  jest.mocked(useOrganization).mockReturnValue({
    organizations,
    organization: organizations.find((entry) => entry.$id === organizationId) ?? null,
    error: null,
    loaded: true,
    select: jest.fn(),
    reload: jest.fn(),
  });
}

const created = '2026-11-01T09:00:00.000+00:00';

function escalation(id: string, name: string) {
  return {
    $id: id,
    $createdAt: created,
    $updatedAt: created,
    name,
    steps: [
      { delay: 0, roles: ['developer'], userIds: [] },
      { delay: 600, roles: [], userIds: ['grace'] },
    ],
    repeat: 1,
  };
}

/** Each organization's escalations, told apart by the organization header the request carries. */
const byOrganization: Record<string, ReturnType<typeof escalation>[]> = {
  acme: [escalation('on-call', 'On-call')],
  personal: [escalation('just-me', 'Just me')],
};

const monitor = {
  $id: 'monitor-1',
  name: 'Checkout API health',
  projectId: 'project-1',
  type: 'http',
  resourceType: 'project',
  resourceId: 'project-1',
  rules: [],
  enabled: true,
  notify: ['owner', 'developer'],
  escalationId: '',
};

function cloud(monitors: object[] = [monitor]) {
  return fakeServer((call) => {
    const organizationId = call.headers['x-appwrite-organization'];
    if (call.path === '/organization/escalations' && call.method === 'GET') {
      return { body: { total: 0, escalations: byOrganization[organizationId] ?? [] } };
    }
    if (call.path === '/organizations/acme/roles' || call.path === '/organizations/personal/roles') {
      return { body: { roles: ['owner'], scopes: ['monitors.read', 'monitors.write'] } };
    }
    if (call.path.endsWith('/memberships')) {
      return {
        body: {
          total: 1,
          memberships: [
            { $id: 'm-1', userId: 'grace', userName: 'Grace Hopper', userEmail: 'grace@acme.dev', confirm: true },
          ],
        },
      };
    }
    if (call.path === '/organizations/acme/monitors') {
      return { body: { total: monitors.length, monitors } };
    }
    if (call.path === '/projects') {
      return { body: { total: 1, projects: [{ $id: 'project-1', name: 'checkout-api', region: 'fra' }] } };
    }
    if (call.method === 'PATCH' && call.path.startsWith('/monitors/')) {
      return { body: { ...monitor, ...(call.body as object) } };
    }
    if (call.method === 'DELETE' && call.path === '/organization/escalations/on-call') {
      return {
        status: 409,
        body: { message: "Escalation 'on-call' is used by monitor 'monitor-1'.", code: 409, type: 'escalation_in_use' },
      };
    }
    return undefined;
  });
}

let client: QueryClient;

function Queries({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

beforeEach(() => {
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  jest.clearAllMocks();
  selectOrganization('acme');
  jest.mocked(useLocalSearchParams).mockReturnValue({});
});

describe('escalation routes', () => {
  it('names the organization on every call, not the one the app has open', async () => {
    const calls = fakeServer((call) =>
      call.method === 'GET' ? { body: { total: 0, escalations: [] } } : { body: escalation('on-call', 'On-call') },
    );

    await listEscalations('acme');
    await createEscalation('personal', {
      name: 'Just me',
      steps: [{ delay: 300, roles: [], userIds: ['me'] }],
      repeat: 2,
    });

    expect(calls.map((call) => [call.method, call.path, call.headers['x-appwrite-organization']])).toEqual([
      ['GET', '/organization/escalations', 'acme'],
      ['POST', '/organization/escalations', 'personal'],
    ]);
    expect(calls[1].body).toEqual({
      escalationId: expect.any(String),
      name: 'Just me',
      steps: [{ delay: 300, roles: [], userIds: ['me'] }],
      repeat: 2,
    });
  });

  it('sends only what an edit changed', async () => {
    const calls = fakeServer(() => ({ body: escalation('on-call', 'Night shift') }));
    const before = escalation('on-call', 'On-call');

    await updateEscalation('acme', 'on-call', escalationChanges(before, { ...before, name: 'Night shift' }));

    expect(calls).toEqual([
      expect.objectContaining({
        method: 'PATCH',
        path: '/organization/escalations/on-call',
        body: { name: 'Night shift' },
      }),
    ]);
  });

  it('sends the same edit with PUT to a server that has no PATCH route yet', async () => {
    const calls = fakeServer((call) =>
      call.method === 'PATCH'
        ? { status: 404, body: { message: 'Route not found.', code: 404, type: 'general_route_not_found' } }
        : { body: escalation('on-call', 'Night shift') },
    );

    await expect(updateEscalation('acme', 'on-call', { name: 'Night shift' })).resolves.toMatchObject({
      name: 'Night shift',
    });

    expect(calls.map((call) => [call.method, call.path, call.body])).toEqual([
      ['PATCH', '/organization/escalations/on-call', { name: 'Night shift' }],
      ['PUT', '/organization/escalations/on-call', { name: 'Night shift' }],
    ]);
  });

  it('reports an escalation a monitor still uses', async () => {
    cloud();

    const refused = await deleteEscalation('acme', 'on-call').catch((caught: unknown) => caught);

    expect(isInUse(refused)).toBe(true);
  });
});

describe('escalations screen', () => {
  it('follows the organization picked, keeping each one’s escalations to itself', async () => {
    const calls = cloud();

    const screenOf = await render(<Escalations />, { wrapper: Queries });
    expect(await screen.findByText('On-call')).toBeTruthy();
    expect(screen.getByText('In Acme Inc')).toBeTruthy();

    selectOrganization('personal');
    await screenOf.rerender(<Escalations />);

    expect(await screen.findByText('Just me')).toBeTruthy();
    expect(screen.queryByText('On-call')).toBeNull();
    expect(client.getQueryData(escalationsQuery('acme').queryKey)?.map((entry) => entry.name)).toEqual(['On-call']);
    expect(client.getQueryData(escalationsQuery('personal').queryKey)?.map((entry) => entry.name)).toEqual(['Just me']);
    expect(
      calls
        .filter((call) => call.path === '/organization/escalations')
        .map((call) => call.headers['x-appwrite-organization']),
    ).toEqual(['acme', 'personal']);
  });

  it('explains when the server has no escalations, without failing', async () => {
    fakeServer((call) =>
      call.path === '/organization/escalations'
        ? { status: 404, body: { message: 'Route not found.', code: 404, type: 'general_route_not_found' } }
        : undefined,
    );

    await render(<Escalations />, { wrapper: Queries });

    expect(await screen.findByText('Escalations aren’t available here yet')).toBeTruthy();
    expect(screen.queryByText('New escalation')).toBeNull();
  });

  it('keeps an escalation a monitor uses, and says how to free it', async () => {
    cloud([{ ...monitor, escalationId: 'on-call' }]);
    const alert = jest.spyOn(Dialog, 'alert').mockImplementation((title, message, buttons?: AlertButton[]) => {
      buttons?.find((button) => button.style === 'destructive')?.onPress?.();
    });
    jest.mocked(useLocalSearchParams).mockReturnValue({ id: 'on-call', organizationId: 'acme' });

    await render(<EscalationEditor />, { wrapper: Queries });
    fireEvent.press(await screen.findByText('Delete escalation'));

    await waitFor(() =>
      expect(alert).toHaveBeenLastCalledWith(
        '“On-call” is still in use',
        'Checkout API health uses it. Open each monitor, tap Escalation and pick None or another escalation, then delete it.',
      ),
    );
    expect(router.back).not.toHaveBeenCalled();
    expect(client.getQueryData(escalationsQuery('acme').queryKey)?.map((entry) => entry.$id)).toEqual(['on-call']);
  });
});

describe('monitor escalation', () => {
  it('assigns an escalation, sending nothing but it', async () => {
    const calls = cloud();
    jest.mocked(useLocalSearchParams).mockReturnValue({ organizationId: 'acme', monitorId: 'monitor-1' });

    await render(<AssignEscalation />, { wrapper: Queries });
    fireEvent.press(await screen.findByText('On-call'));

    await waitFor(() => expect(router.back).toHaveBeenCalled());
    const update = calls.find((call) => call.method === 'PATCH');
    expect(update).toMatchObject({ host: 'fra.cloud.appwrite.io', path: '/monitors/http/monitor-1' });
    expect(update?.body).toEqual({ escalationId: 'on-call' });
  });

  it('clears it with an empty ID, keeping the roles it goes back to', async () => {
    const calls = cloud([{ ...monitor, type: 'usage', escalationId: 'on-call' }]);
    jest.mocked(useLocalSearchParams).mockReturnValue({ organizationId: 'acme', monitorId: 'monitor-1' });

    await render(<AssignEscalation />, { wrapper: Queries });
    expect(await screen.findByText('Clearing it notifies Owners, Developers again.')).toBeTruthy();
    fireEvent.press(screen.getByText('None'));

    await waitFor(() => expect(router.back).toHaveBeenCalled());
    const update = calls.find((call) => call.method === 'PATCH');
    expect(update).toMatchObject({ path: '/monitors/usage/monitor-1', body: { escalationId: '' } });
    expect(update?.body).not.toHaveProperty('notify');
  });

  it('sends nothing when the pick is the one it has', async () => {
    const calls = cloud([{ ...monitor, escalationId: 'on-call' }]);
    jest.mocked(useLocalSearchParams).mockReturnValue({ organizationId: 'acme', monitorId: 'monitor-1' });

    await render(<AssignEscalation />, { wrapper: Queries });
    fireEvent.press(await screen.findByText('On-call'));

    expect(router.back).toHaveBeenCalled();
    expect(calls.some((call) => call.method === 'PATCH' || call.method === 'PUT')).toBe(false);
  });
});
