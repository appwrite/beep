import { useSyncExternalStore } from 'react';

/**
 * Projects whose monitors the server refused to change in this session, as `organization/project`: a member's role
 * can differ from one project to the next. The app can't read it before trying, so after one refusal the threshold
 * stops offering a change that would fail again. It lasts until the app restarts, when a role changed since takes
 * effect.
 */
const refused = new Set<string>();
const listeners = new Set<() => void>();

export function refuse(organizationId: string, projectId: string): void {
  const key = `${organizationId}/${projectId}`;
  if (refused.has(key)) {
    return;
  }
  refused.add(key);
  listeners.forEach((listener) => listener());
}

/** Whether to offer changing a project's monitors: until the server has refused it once. */
export function useEditable(organizationId: string, projectId: string): boolean {
  return useSyncExternalStore(subscribe, () => !refused.has(`${organizationId}/${projectId}`));
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
