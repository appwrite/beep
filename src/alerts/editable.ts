import { useSyncExternalStore } from 'react';

/**
 * Organizations whose monitors the server refused to change in this session. The app can't read a member's role
 * before trying, so after one refusal the threshold stops offering a change that would fail again. It lasts until the
 * app restarts, when a role changed since takes effect.
 */
const refused = new Set<string>();
const listeners = new Set<() => void>();

export function refuse(organizationId: string): void {
  if (refused.has(organizationId)) {
    return;
  }
  refused.add(organizationId);
  listeners.forEach((listener) => listener());
}

/** Whether to offer changing the organization's monitors: until the server has refused it once. */
export function useEditable(organizationId: string): boolean {
  return useSyncExternalStore(subscribe, () => !refused.has(organizationId));
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
