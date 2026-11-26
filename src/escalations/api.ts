import { ID, type Models, Organization, Query } from '@appwrite.io/console';
import { AppwriteException } from 'react-native-appwrite';

import { mockMonitors } from '@/alerts/mock';
import { consoleClient, demo } from '@/appwrite/client';
import { mockEscalations } from '@/escalations/mock';
import type { Escalation, EscalationInput } from '@/escalations/model';

/**
 * Escalations belong to an organization: their routes act on the one `X-Appwrite-Organization` names, so every
 * call here names it rather than relying on whichever organization the app has open.
 */
function organization(organizationId: string): Organization {
  return new Organization(consoleClient({ organizationId }));
}

const page = 100;

/** A copy, as a server reply would be, so a cached list doesn't change under the query when the mock does. */
function copy(escalation: Escalation): Escalation {
  return { ...escalation, steps: escalation.steps.map((step) => ({ ...step })) };
}

export async function listEscalations(organizationId: string): Promise<Escalation[]> {
  if (demo) {
    return (mockEscalations[organizationId] ?? []).map(copy);
  }
  const escalations: Escalation[] = [];
  let cursor: string | null = null;
  do {
    const reply: Models.EscalationList = await organization(organizationId).listEscalations({
      queries: [Query.limit(page), ...(cursor === null ? [] : [Query.cursorAfter(cursor)])],
      total: false,
    });
    escalations.push(...reply.escalations);
    cursor = reply.escalations.length === page ? reply.escalations[page - 1].$id : null;
  } while (cursor !== null);
  return escalations;
}

export async function createEscalation(organizationId: string, input: EscalationInput): Promise<Escalation> {
  if (demo) {
    const now = new Date().toISOString();
    const created: Escalation = { $id: ID.unique(), $createdAt: now, $updatedAt: now, ...input };
    mockEscalations[organizationId] = [...(mockEscalations[organizationId] ?? []), created];
    return copy(created);
  }
  return organization(organizationId).createEscalation({ escalationId: ID.unique(), ...input });
}

/** Sends only the fields in `changes`; the server keeps the rest. */
export async function updateEscalation(
  organizationId: string,
  escalationId: string,
  changes: Partial<EscalationInput>,
): Promise<Escalation> {
  if (demo) {
    const list = mockEscalations[organizationId] ?? [];
    const index = list.findIndex((entry) => entry.$id === escalationId);
    if (index === -1) {
      throw new AppwriteException('Escalation not found.', 404, 'escalation_not_found');
    }
    list[index] = { ...list[index], ...changes, $updatedAt: new Date().toISOString() };
    return copy(list[index]);
  }
  return organization(organizationId).updateEscalation({ escalationId, ...changes });
}

/** Refused with `escalation_in_use` while a monitor uses the escalation. */
export async function deleteEscalation(organizationId: string, escalationId: string): Promise<void> {
  if (demo) {
    const monitor = mockMonitors.find((entry) => entry.escalationId === escalationId);
    if (monitor !== undefined) {
      throw new AppwriteException(
        `Escalation '${escalationId}' is used by monitor '${monitor.$id}'.`,
        409,
        'escalation_in_use',
      );
    }
    mockEscalations[organizationId] = (mockEscalations[organizationId] ?? []).filter(
      (entry) => entry.$id !== escalationId,
    );
    return;
  }
  await organization(organizationId).deleteEscalation({ escalationId });
}

/** A monitor still uses the escalation, so the server kept it. */
export function isInUse(error: unknown): boolean {
  return error instanceof AppwriteException && error.type === 'escalation_in_use';
}
