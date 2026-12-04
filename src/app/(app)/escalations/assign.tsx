import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { ActivityIndicator, Alert as Dialog, ScrollView, StyleSheet, View } from 'react-native';
import { AppwriteException } from 'react-native-appwrite';

import { formatRoles } from '@/alerts/format';
import { findMonitor, isBudget } from '@/alerts/model';
import { monitorsQuery } from '@/alerts/queries';
import { useMonitorUpdate } from '@/alerts/use-monitor-update';
import { track } from '@/analytics/tracker';
import { isForbidden, isUnavailable } from '@/appwrite/client';
import { Row, Section } from '@/components/section';
import { formatClearing, formatSummary } from '@/escalations/model';
import { escalationsQuery } from '@/escalations/queries';
import { useCanManageEscalations, useMemberName } from '@/escalations/use-escalations';
import { space } from '@/theme/tokens';
import { useLayout } from '@/theme/use-layout';
import { usePalette } from '@/theme/use-palette';

type Params = { organizationId: string; monitorId: string; projectId?: string };

/**
 * Picks the escalation a usage or probe monitor notifies its team through, from the monitor's organization, or none,
 * which goes back to its roles. Only a different pick is sent, and only the escalation: the roles stay as they are.
 */
export default function AssignEscalation() {
  const palette = usePalette();
  const layout = useLayout();
  const client = useQueryClient();
  const { organizationId, monitorId, projectId } = useLocalSearchParams<Params>();
  const monitors = useQuery(monitorsQuery(organizationId));
  const escalations = useQuery(escalationsQuery(organizationId));
  const canManage = useCanManageEscalations(organizationId);
  const memberName = useMemberName(organizationId);
  const update = useMonitorUpdate(organizationId);
  const [saving, setSaving] = useState<string | null>(null);
  const monitor = findMonitor(monitors.data, monitorId, projectId);

  if (monitor === undefined || isBudget(monitor)) {
    return (
      <View style={[styles.content, { backgroundColor: palette.background.default }]}>
        <Section>
          <Row
            title={
              monitor !== undefined
                ? 'This monitor can’t use an escalation.'
                : monitors.isError
                  ? monitors.error.message
                  : monitors.isSuccess
                    ? 'This monitor no longer exists.'
                    : 'Loading monitor…'
            }
          />
        </Section>
      </View>
    );
  }

  const selected = monitor.escalationId ?? '';

  async function pick(escalationId: string) {
    if (monitor === undefined || saving !== null) {
      return;
    }
    if (escalationId === selected) {
      router.back();
      return;
    }
    setSaving(escalationId);
    try {
      await update(monitor, { escalationId });
      track(escalationId === '' ? 'escalation_cleared' : 'escalation_assigned', { path: '/escalations/assign' });
      router.back();
    } catch (caught) {
      if (isForbidden(caught)) {
        Dialog.alert('You can’t change this monitor', 'Ask an owner or developer of its project.');
      } else if (caught instanceof AppwriteException && caught.type === 'escalation_not_found') {
        void client.invalidateQueries({ queryKey: escalationsQuery(organizationId).queryKey });
        Dialog.alert('That escalation is gone', 'Someone deleted it. Pick another one.');
      } else {
        Dialog.alert('Couldn’t change the escalation', caught instanceof Error ? caught.message : String(caught));
      }
    } finally {
      setSaving(null);
    }
  }

  // One width for the spinner, the check and neither, so picking doesn't narrow the row's text and rewrap it.
  const mark = (escalationId: string) => (
    <View style={styles.mark}>
      {saving === escalationId ? (
        <ActivityIndicator />
      ) : (
        escalationId === selected && (
          <SymbolView name={{ ios: 'checkmark', android: 'check' }} size={22} tintColor={palette.foreground.accent} />
        )
      )}
    </View>
  );

  const listed = escalations.data ?? [];
  // An escalation the list doesn't have, such as one this role can't read, still shows as the current pick.
  const unknown = selected !== '' && !listed.some((entry) => entry.$id === selected);

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      style={{ backgroundColor: palette.background.default }}
      contentContainerStyle={[styles.content, layout.reading]}>
      <Section
        title={monitor.name}
        footer={
          selected === ''
            ? 'An escalation notifies its steps in turn until someone acknowledges the alert.'
            : formatClearing(monitor.notify)
        }>
        <Row
          title="None"
          subtitle={
            monitor.notify.length === 0 ? 'Only the alert events' : `Notify ${formatRoles(monitor.notify)} once`
          }
          selected={selected === ''}
          accessory={mark('')}
          onPress={() => void pick('')}
        />
        {unknown && <Row title="Current escalation" subtitle={selected} selected accessory={mark(selected)} />}
        {listed.map((escalation) => (
          <Row
            key={escalation.$id}
            title={escalation.name}
            subtitle={formatSummary(escalation, memberName)}
            selected={escalation.$id === selected}
            accessory={mark(escalation.$id)}
            onPress={() => void pick(escalation.$id)}
          />
        ))}
        {escalations.isLoading && <Row title="Loading escalations…" />}
        {escalations.isError && (
          <Row
            title={
              isUnavailable(escalations.error)
                ? 'Escalations aren’t available here yet'
                : 'Couldn’t load the organization’s escalations'
            }
          />
        )}
      </Section>
      {canManage && escalations.data !== undefined && (
        <Section>
          <Row
            title="New escalation"
            icon={{ ios: 'plus', android: 'add' }}
            onPress={() => router.push({ pathname: '/escalations/[id]', params: { id: 'new', organizationId } })}
          />
        </Section>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    flexGrow: 1,
    padding: space.l,
    gap: space.xxl,
  },
  mark: {
    width: 22,
    alignItems: 'center',
  },
});
