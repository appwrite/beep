import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react-native';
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

  it('offers mute only when a push supplied a token', async () => {
    serve({});
    jest.mocked(useLocalSearchParams).mockReturnValue({ id: 'alert-1', token: 'push-token' });

    await render(<AlertDetail />, { wrapper: Queries });

    expect(await screen.findByText('Mute this monitor')).toBeTruthy();
  });

  it('shows the error when the alert can’t load', async () => {
    jest.mocked(useLocalSearchParams).mockReturnValue({ id: 'missing' });
    fakeServer(() => undefined);

    await render(<AlertDetail />, { wrapper: Queries });

    expect(await screen.findByText('Not found')).toBeTruthy();
  });
});
