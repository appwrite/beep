import type { Sample } from '@/alerts/mock';
import type { Alert } from '@/alerts/model';
import {
  escalationChanges,
  escalationOf,
  formatDelay,
  formatEffect,
  formatProgress,
  invalidity,
  unitOf,
} from '@/escalations/model';

import { alert } from '../support/alert';

const steps = [
  { delay: 0, roles: ['developer'], userIds: [] },
  { delay: 600, roles: [], userIds: ['grace'] },
];

const escalating = (fields: Partial<Sample<Alert>>) =>
  escalationOf(alert({ escalationId: 'on-call', escalationStep: 1, escalationRound: 0, ...fields }))!;

describe('escalationOf', () => {
  it('is null for an alert without one, or from a server without escalations', () => {
    expect(escalationOf(alert({}))).toBeNull();
    expect(escalationOf(alert({ escalationId: '' }))).toBeNull();
  });

  it('does not take an empty next time for an acknowledgement', () => {
    expect(escalating({ escalatesAt: null }).state).toBe('finished');
    expect(escalating({ escalatesAt: null, status: 'resolved' }).state).toBe('resolved');
    expect(escalating({ escalatesAt: null, acknowledgedAt: '2026-11-04T13:05:00.000+00:00' }).state).toBe(
      'acknowledged',
    );
    expect(escalating({ escalatesAt: '2026-11-04T13:15:00.000+00:00' }).state).toBe('waiting');
  });

  it('reads missing step and round as the server’s defaults', () => {
    expect(escalationOf(alert({ escalationId: 'on-call' }))).toMatchObject({ step: 0, round: 0, escalatesAt: null });
  });
});

describe('formatProgress', () => {
  it('counts steps and rounds as the console does', () => {
    expect(formatProgress(escalating({ escalationStep: 0 }), 2)).toBe('No step notified yet');
    expect(formatProgress(escalating({ escalationStep: 1 }), 2)).toBe('Step 1 of 2');
    expect(formatProgress(escalating({ escalationStep: 2, escalationRound: 1 }), 2)).toBe('Step 2 of 2 · round 2');
    expect(formatProgress(escalating({ escalationStep: 3 }), 2)).toBe('Step 2 of 2');
    expect(formatProgress(escalating({ escalationStep: 1 }), undefined)).toBe('Step 1');
  });
});

describe('formatEffect', () => {
  it('says what acknowledging and undoing do', () => {
    expect(formatEffect(escalating({ escalatesAt: '2026-11-04T13:15:00.000+00:00' }), steps)).toBe(
      'Acknowledging stops the escalation, so no more steps are notified.',
    );
    const acknowledged = { acknowledgedAt: '2026-11-04T13:05:00.000+00:00', escalatesAt: null };
    expect(formatEffect(escalating(acknowledged), steps)).toBe(
      'Undo resumes the escalation: step 2 is notified 10 minutes later.',
    );
    expect(formatEffect(escalating({ ...acknowledged, escalationStep: 2 }), steps)).toBe(
      'Every step was notified before it was acknowledged, so undoing notifies nobody again.',
    );
    expect(formatEffect(escalating(acknowledged), undefined)).toBe('Undo resumes the escalation from its next step.');
    expect(formatEffect(escalating({ escalatesAt: null, status: 'resolved' }), steps)).toBeNull();
  });
});

describe('delays', () => {
  it('reads seconds in the largest unit they fill', () => {
    expect(formatDelay(0)).toBe('Right away');
    expect(formatDelay(60)).toBe('1 minute');
    expect(formatDelay(5400)).toBe('90 minutes');
    expect(formatDelay(7200)).toBe('2 hours');
    expect(formatDelay(172_800)).toBe('2 days');
    expect(formatDelay(90)).toBe('90 seconds');
    expect(unitOf(0)).toBe('minutes');
    expect(unitOf(86_400)).toBe('days');
  });
});

describe('the form', () => {
  const base = { name: 'On-call', steps, repeat: 1 };

  it('needs a name, a recipient per step and a wait of 30 days at most', () => {
    expect(invalidity(base)).toBeNull();
    expect(invalidity({ ...base, name: ' ' })).toBe('Enter a name.');
    expect(invalidity({ ...base, steps: [{ delay: 0, roles: [], userIds: [] }] })).toBe(
      'Step 1 notifies nobody. Pick a role or a member.',
    );
    expect(invalidity({ ...base, steps: [{ ...steps[0], delay: 2_592_001 }] })).toBe(
      'Step 1 can wait 30 days at most.',
    );
    expect(invalidity({ ...base, steps: [{ ...steps[0], delay: Number.NaN }] })).toBe('Enter how long step 1 waits.');
  });

  it('keeps only what changed', () => {
    expect(escalationChanges(base, base)).toEqual({});
    expect(escalationChanges(base, { ...base, repeat: 0 })).toEqual({ repeat: 0 });
    const reordered = [steps[1], steps[0]];
    expect(escalationChanges(base, { ...base, steps: reordered })).toEqual({ steps: reordered });
  });
});
