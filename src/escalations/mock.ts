import type { Escalation } from '@/escalations/model';
import type { Member } from '@/organizations/members';

const created = '2026-10-02T09:00:00.000+00:00';

/** Escalations for demo mode, by organization, so switching organizations shows each its own. */
export const mockEscalations: Record<string, Escalation[]> = {
  acme: [
    {
      $id: 'on-call',
      $createdAt: created,
      $updatedAt: created,
      name: 'On-call',
      steps: [
        { delay: 0, roles: ['developer'], userIds: [] },
        { delay: 600, roles: [], userIds: ['ada', 'grace'] },
      ],
      repeat: 1,
    },
    {
      $id: 'business-hours',
      $createdAt: created,
      $updatedAt: created,
      name: 'Business hours',
      steps: [
        { delay: 0, roles: [], userIds: ['ada'] },
        { delay: 1800, roles: ['owner'], userIds: [] },
      ],
      repeat: 0,
    },
  ],
  personal: [
    {
      $id: 'just-me',
      $createdAt: created,
      $updatedAt: created,
      name: 'Just me',
      steps: [{ delay: 300, roles: [], userIds: ['demo'] }],
      repeat: 2,
    },
  ],
};

/** Confirmed members for demo mode, by organization. */
export const mockMembers: Record<string, Member[]> = {
  acme: [
    { userId: 'demo', name: 'Walter O’Brien', email: 'walter@acme.dev' },
    { userId: 'ada', name: 'Ada Lovelace', email: 'ada@acme.dev' },
    { userId: 'grace', name: 'Grace Hopper', email: 'grace@acme.dev' },
    { userId: 'linus', name: 'Linus Torvalds', email: 'linus@acme.dev' },
  ],
  personal: [{ userId: 'demo', name: 'Walter O’Brien', email: 'walter@acme.dev' }],
};
