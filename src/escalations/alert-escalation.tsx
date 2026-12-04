import { router } from 'expo-router';

import type { Alert } from '@/alerts/model';
import { Row, Section } from '@/components/section';
import {
  type AlertEscalation,
  type Escalation,
  escalationOf,
  formatAudience,
  formatNext,
  formatProgress,
} from '@/escalations/model';
import { useMemberName } from '@/escalations/use-escalations';

type Props = {
  alert: Alert;
  /** The organization's escalations; undefined while loading or on a server without them. */
  escalations: Escalation[] | undefined;
  organizationId: string;
};

/**
 * Where an escalating alert's escalation stands: which steps were notified, and when the next one is or why none is.
 * Nothing shows for an alert that doesn't escalate, including every alert from a server without escalations.
 */
export function AlertEscalationSection({ alert, escalations, organizationId }: Props) {
  const memberName = useMemberName(organizationId);
  const escalation = escalationOf(alert);
  if (escalation === null) {
    return null;
  }
  const definition = escalations?.find((entry) => entry.$id === escalation.escalationId);
  const next = nextStep(escalation, definition);
  return (
    <Section title="Escalation">
      <Row
        title="Policy"
        value={definition?.name ?? 'Escalation'}
        onPress={
          definition === undefined
            ? undefined
            : () => router.push({ pathname: '/escalations', params: { organizationId } })
        }
      />
      <Row title="Notified" value={formatProgress(escalation, definition?.steps.length)} />
      <Row
        title={escalation.state === 'waiting' ? 'Next notification' : 'Next'}
        // A blank line once nothing is due, so acknowledging doesn't pull the sections under it up by a line.
        subtitle={next === null ? ' ' : `Step ${next.index + 1} · ${formatAudience(next.step, memberName)}`}
        value={formatNext(escalation)}
      />
    </Section>
  );
}

/** The step due next while one is, from the escalation as it is now; the alert keeps the steps it started with. */
function nextStep(escalation: AlertEscalation, definition: Escalation | undefined) {
  const step = definition?.steps[escalation.step];
  return escalation.state !== 'waiting' || step === undefined ? null : { index: escalation.step, step };
}
