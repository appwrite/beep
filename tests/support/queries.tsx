import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

export const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });

// Drop cached data and its garbage collection timers even when a test fails.
afterEach(() => client.clear());

export function Queries({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
