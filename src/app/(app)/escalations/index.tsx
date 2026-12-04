import { useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import type { ReactNode } from 'react';
import { RefreshControl, ScrollView, StyleSheet } from 'react-native';

import { monitorsQuery } from '@/alerts/queries';
import { isForbidden, isUnavailable } from '@/appwrite/client';
import { Row, Section } from '@/components/section';
import { formatSummary } from '@/escalations/model';
import { escalationsQuery, membersQuery } from '@/escalations/queries';
import { useCanManageEscalations, useMemberName } from '@/escalations/use-escalations';
import { useOrganization } from '@/organizations/context';
import { space } from '@/theme/tokens';
import { useLayout } from '@/theme/use-layout';
import { usePalette } from '@/theme/use-palette';

type Params = { organizationId?: string };

/**
 * The organization's escalations: who a monitor's alert notifies, step by step, until someone acknowledges it. They
 * follow the organization picked in the app, or the one an alert or monitor came from.
 */
export default function Escalations() {
  const palette = usePalette();
  const layout = useLayout();
  const params = useLocalSearchParams<Params>();
  const { organizations, organization } = useOrganization();
  const organizationId = params.organizationId || organization?.$id || '';
  const name = organizations.find((entry) => entry.$id === organizationId)?.name ?? organization?.name ?? '';
  const escalations = useQuery(escalationsQuery(organizationId));
  const monitors = useQuery(monitorsQuery(organizationId));
  const canManage = useCanManageEscalations(organizationId);
  const memberName = useMemberName(organizationId);
  const members = useQuery(membersQuery(organizationId));

  const usedBy = (escalationId: string) =>
    (monitors.data ?? []).filter((monitor) => monitor.escalationId === escalationId).length;

  function open(id: string) {
    router.push({ pathname: '/escalations/[id]', params: { id, organizationId } });
  }

  let body: ReactNode;
  if (escalations.isError) {
    body = (
      <Section>
        <Row
          title={
            isUnavailable(escalations.error)
              ? 'Escalations aren’t available here yet'
              : isForbidden(escalations.error)
                ? 'Your role can’t see escalations'
                : 'Couldn’t load escalations'
          }
          subtitle={
            isUnavailable(escalations.error)
              ? 'Alerts notify each monitor’s roles, as before.'
              : isForbidden(escalations.error)
                ? `Ask an owner of ${name}.`
                : escalations.error.message
          }
        />
      </Section>
    );
  } else if (
    escalations.data === undefined ||
    // The counts of monitors and the members' names fill in the rows, so they're waited for rather than rewrapping them.
    (monitors.data === undefined && !monitors.isError) ||
    (members.data === undefined && !members.isError)
  ) {
    body = (
      <Section title={name === '' ? undefined : `In ${name}`}>
        <Row title="Loading escalations…" />
      </Section>
    );
  } else {
    body = (
      <Section
        title={name === '' ? undefined : `In ${name}`}
        footer="A monitor with an escalation notifies its steps in turn while its alert fires, until someone acknowledges it or it resolves.">
        {escalations.data.length === 0 ? (
          <Row title="No escalations yet" />
        ) : (
          escalations.data.map((escalation) => {
            const count = usedBy(escalation.$id);
            return (
              <Row
                key={escalation.$id}
                title={escalation.name}
                subtitle={formatSummary(escalation, memberName)}
                value={count === 0 ? undefined : `${count} ${count === 1 ? 'monitor' : 'monitors'}`}
                onPress={() => open(escalation.$id)}
              />
            );
          })
        )}
      </Section>
    );
  }

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      style={{ backgroundColor: palette.background.default }}
      contentContainerStyle={[styles.content, layout.reading]}
      refreshControl={
        <RefreshControl
          refreshing={escalations.isRefetching}
          onRefresh={() => void Promise.all([escalations.refetch(), monitors.refetch()])}
        />
      }>
      {body}
      {canManage && escalations.data !== undefined && (
        <Section>
          <Row title="New escalation" icon={{ ios: 'plus', android: 'add' }} onPress={() => open('new')} />
        </Section>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: space.l,
    gap: space.xxl,
    paddingBottom: space.xxl * 2,
  },
});
