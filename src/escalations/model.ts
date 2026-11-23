import { formatDuration, formatRoles, formatTime } from '@/alerts/format';
import type { Alert, Monitor } from '@/alerts/model';

/** Who one step notifies, once it has waited `delay` seconds: after the alert fires for the first step, after the previous step for the others. */
export type EscalationStep = {
  delay: number;
  /** Organization roles, such as `owner` or `developer`. */
  roles: string[];
  /** Organization members, whatever their role. */
  userIds: string[];
};

/** The console's `Escalation` model: an organization's steps, notified in turn until someone acknowledges the alert. */
export type Escalation = {
  $id: string;
  $createdAt: string;
  $updatedAt: string;
  name: string;
  steps: EscalationStep[];
  /** How many more times the steps run from the first, a monitor's cooldown after the last step. */
  repeat: number;
};

export type EscalationList = {
  total: number;
  escalations: Escalation[];
};

/** What `createEscalation` takes, and the fields `updateEscalation` may change. */
export type EscalationInput = Pick<Escalation, 'name' | 'steps' | 'repeat'>;

/** The roles a step can notify; the server checks them against its own list. */
export const roles = ['owner', 'developer'];

/** Most rounds after the first. */
export const maxRepeat = 9;

/** Longest a step can wait: 30 days. */
export const maxDelay = 2_592_000;

/**
 * Where an alert's escalation stands, as the console reads it. An empty `escalatesAt` alone doesn't mean someone
 * acknowledged the alert: it is also empty once the alert resolved or every step went out.
 */
export type EscalationState = 'waiting' | 'acknowledged' | 'resolved' | 'finished';

/** An alert's escalation, with the defaults the server gives fields it leaves out. Null when the alert doesn't escalate. */
export type AlertEscalation = {
  escalationId: string;
  state: EscalationState;
  /** Index of the next step, which is also how many of this round's steps have been notified. */
  step: number;
  round: number;
  escalatesAt: string | null;
};

export function escalationOf(alert: Alert): AlertEscalation | null {
  if (!alert.escalationId) {
    return null;
  }
  const escalatesAt = alert.escalatesAt ?? null;
  const state: EscalationState = alert.acknowledgedAt
    ? 'acknowledged'
    : escalatesAt !== null
      ? 'waiting'
      : alert.status === 'resolved'
        ? 'resolved'
        : 'finished';
  return {
    escalationId: alert.escalationId,
    state,
    step: alert.escalationStep ?? 0,
    round: alert.escalationRound ?? 0,
    escalatesAt,
  };
}

/** How far it got: `Step 1 of 2 · round 2`, as the console counts them. `total` is unknown when the escalation can't be read. */
export function formatProgress(escalation: AlertEscalation, total: number | undefined): string {
  const step =
    escalation.step === 0
      ? 'No step notified yet'
      : total === undefined
        ? `Step ${escalation.step}`
        : `Step ${Math.min(escalation.step, total)} of ${total}`;
  return escalation.round > 0 ? `${step} · round ${escalation.round + 1}` : step;
}

/** What happens next: when the next step is due, or why nothing is. */
export function formatNext(escalation: AlertEscalation, now: Date = new Date()): string {
  switch (escalation.state) {
    case 'waiting': {
      const at = escalation.escalatesAt ?? now.toISOString();
      return new Date(at) <= now
        ? `Due now (${formatTime(at)})`
        : `${formatTime(at)}, in ${formatDuration(now.toISOString(), at)}`;
    }
    case 'acknowledged':
      return 'Stopped, acknowledged';
    case 'resolved':
      return 'Stopped, resolved';
    case 'finished':
      return 'All steps notified';
  }
}

/**
 * Whether undoing the acknowledgement notifies anyone again: the server goes on from the next step, unless every step
 * already went out. Unknown steps count as some left, since the server decides.
 */
export function resumes(escalation: AlertEscalation, total: number | undefined): boolean {
  return total === undefined || escalation.step < total;
}

/** What acknowledging, or undoing it, does to the escalation, for the line under the button. */
export function formatEffect(escalation: AlertEscalation, steps: EscalationStep[] | undefined): string | null {
  if (escalation.state === 'waiting') {
    return 'Acknowledging stops the escalation, so no more steps are notified.';
  }
  if (escalation.state !== 'acknowledged') {
    return null;
  }
  if (!resumes(escalation, steps?.length)) {
    return 'Every step was notified before it was acknowledged, so undoing notifies nobody again.';
  }
  const next = steps?.[escalation.step];
  return next === undefined
    ? 'Undo resumes the escalation from its next step.'
    : `Undo resumes the escalation: step ${escalation.step + 1} is notified ${formatDelay(next.delay).toLowerCase()}${next.delay === 0 ? '' : ' later'}.`;
}

const plural = (count: number, unit: string) => `${count} ${unit}${count === 1 ? '' : 's'}`;

/** A step's wait in the largest unit it fills exactly: `Right away`, `10 minutes`, `2 hours`, `90 seconds`. */
export function formatDelay(seconds: number): string {
  if (seconds === 0) {
    return 'Right away';
  }
  const unit = unitOf(seconds);
  return plural(seconds / units[unit], unit.slice(0, -1));
}

/** The units a delay is typed in. */
export const units = { seconds: 1, minutes: 60, hours: 3600, days: 86_400 } as const;

export type Unit = keyof typeof units;

/** The largest unit a delay fills exactly, so editing it changes nothing until the person does. */
export function unitOf(seconds: number): Unit {
  if (seconds > 0 && seconds % units.days === 0) {
    return 'days';
  }
  if (seconds > 0 && seconds % units.hours === 0) {
    return 'hours';
  }
  return seconds % units.minutes === 0 ? 'minutes' : 'seconds';
}

/** Who a step notifies, roles first: `Developers, Ada`. Members who left read as their ID. */
export function formatAudience(step: EscalationStep, memberName: (userId: string) => string): string {
  const names = [...step.roles.map((role) => formatRoles([role])), ...step.userIds.map(memberName)];
  return names.length === 0 ? 'Nobody' : names.join(', ');
}

/** When a step is notified, relative to what comes before it. */
export function formatWhen(step: EscalationStep, index: number): string {
  if (step.delay === 0) {
    return index === 0 ? 'When the alert fires' : `With step ${index}`;
  }
  return `${formatDelay(step.delay)} after ${index === 0 ? 'the alert fires' : `step ${index}`}`;
}

/** The steps in one line: `Developers right away → Ada, Grace after 10 minutes`. */
export function formatSummary(escalation: Escalation, memberName: (userId: string) => string): string {
  const steps = escalation.steps
    .map(
      (step) =>
        `${formatAudience(step, memberName)} ${step.delay === 0 ? 'right away' : `after ${formatDelay(step.delay).toLowerCase()}`}`,
    )
    .join(' → ');
  return escalation.repeat > 0 ? `${steps} · repeats ${escalation.repeat}×` : steps;
}

/** Why the form can't be saved yet, or null when it can. */
export function invalidity(input: EscalationInput): string | null {
  if (input.name.trim() === '') {
    return 'Enter a name.';
  }
  if (input.steps.length === 0) {
    return 'Add a step.';
  }
  for (const [index, step] of input.steps.entries()) {
    if (!Number.isInteger(step.delay) || step.delay < 0) {
      return `Enter how long step ${index + 1} waits.`;
    }
    if (step.delay > maxDelay) {
      return `Step ${index + 1} can wait 30 days at most.`;
    }
    if (step.roles.length === 0 && step.userIds.length === 0) {
      return `Step ${index + 1} notifies nobody. Pick a role or a member.`;
    }
  }
  return null;
}

/** Only what changed, as `updateEscalation` takes it, so an edit doesn't rewrite what someone else changed meanwhile. */
export function escalationChanges(before: EscalationInput, after: EscalationInput): Partial<EscalationInput> {
  const changes: Partial<EscalationInput> = {};
  if (before.name !== after.name) {
    changes.name = after.name;
  }
  const shape = (steps: EscalationStep[]) =>
    JSON.stringify(steps.map((step) => ({ delay: step.delay, roles: step.roles, userIds: step.userIds })));
  if (shape(before.steps) !== shape(after.steps)) {
    changes.steps = after.steps;
  }
  if (before.repeat !== after.repeat) {
    changes.repeat = after.repeat;
  }
  return changes;
}

/** What clearing a monitor's escalation goes back to: its `notify` roles, which it keeps while the escalation is set. */
export function formatClearing(notify: string[]): string {
  return notify.length === 0
    ? 'Clearing it leaves only the alert events.'
    : `Clearing it notifies ${formatRoles(notify)} again.`;
}

/** Why the server kept an escalation, and how to free it: each monitor that uses it moves to another or to none. */
export function formatInUse(monitors: Monitor[], escalation: Pick<Escalation, '$id'>): string {
  const names = monitors.filter((monitor) => monitor.escalationId === escalation.$id).map((monitor) => monitor.name);
  const who =
    names.length === 0 ? 'A monitor uses it.' : `${names.join(', ')} ${names.length === 1 ? 'uses' : 'use'} it.`;
  return `${who} Open each monitor, tap Escalation and pick None or another escalation, then delete it.`;
}

/** The waits most steps use, offered before a custom one. */
export const delayPresets = [0, 300, 600, 900, 1800, 3600];

/** A wait as a short label for a choice: `Right away`, `10 min`, `1 hour`, `2 days`. */
export function formatShortDelay(seconds: number): string {
  if (seconds === 0) {
    return 'Right away';
  }
  const unit = unitOf(seconds);
  const count = seconds / units[unit];
  const short: Record<Unit, string> = {
    seconds: 'sec',
    minutes: 'min',
    hours: count === 1 ? 'hour' : 'hours',
    days: count === 1 ? 'day' : 'days',
  };
  return `${count} ${short[unit]}`;
}

/** How many times the steps repeat, for its picker and the editor's row. */
export function formatRepeat(repeat: number): string {
  return repeat === 0 ? 'Don’t repeat' : `${repeat} more ${repeat === 1 ? 'time' : 'times'}`;
}

/** What the repeats add up to, under the editor's Repeat row. */
export function formatRounds(repeat: number): string {
  return repeat === 0
    ? 'The steps run once. Turn it up to start again from step 1 while nobody has acknowledged the alert.'
    : `The steps run ${repeat + 1} times in all while nobody has acknowledged the alert, each round a monitor’s cooldown after the last step.`;
}
