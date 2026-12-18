import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Alert as Dialog, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Acknowledgement } from '@/alerts/acknowledgement';
import { muteMonitor, unmuteMonitor } from '@/alerts/api';
import { markAlertsRead } from '@/alerts/reads';
import {
  formatAgo,
  formatDateTime,
  formatAcknowledger,
  formatDuration,
  formatValue,
  metricLabel,
  ratio,
} from '@/alerts/format';
import { AlertHistory } from '@/alerts/history';
import { type Alert, findMonitor, isBudget, projectOf } from '@/alerts/model';
import { formatCode, formatLatency, isProbe, type ProbeType, resultLabel } from '@/alerts/probe';
import { ProbeCheck } from '@/alerts/probe-check';
import { severityOf } from '@/alerts/severity';
import { ThresholdLine } from '@/alerts/threshold-line';
import { alertQuery, alertsQuery, monitorsQuery } from '@/alerts/queries';
import { track } from '@/analytics/tracker';
import { useSession } from '@/auth/session';
import { useOrganization } from '@/organizations/context';
import { useProjectNames } from '@/projects/use-names';
import { openConsole } from '@/appwrite/client';
import { consoleUrl, isTrusted } from '@/appwrite/urls';
import { Button } from '@/components/button';
import { AlertEscalationSection } from '@/escalations/alert-escalation';
import { escalationOf, formatEffect } from '@/escalations/model';
import { escalationsQuery, membersQuery } from '@/escalations/queries';
import { Row, Section } from '@/components/section';
import { StatusPill } from '@/components/status-pill';
import { fonts, radius, space } from '@/theme/tokens';
import { useLayout } from '@/theme/use-layout';
import { usePalette } from '@/theme/use-palette';

type Params = {
  id: string;
  organizationId?: string;
  /** From a push: the console page of the alert, and the token that mutes its monitor. */
  url?: string;
  token?: string;
  /** From the notification Beep posts after a push's button ran: what it did. */
  outcome?: string;
};

export default function AlertDetail() {
  const palette = usePalette();
  const layout = useLayout();
  const params = useLocalSearchParams<Params>();
  const { organization, organizations, select } = useOrganization();
  const organizationId = params.organizationId || organization?.$id || '';
  // A push for another organization’s alert switches the app to it, once, so the list under the alert and the other
  // tabs show the alert’s organization. A later switch by hand is kept.
  const followed = useRef('');
  useEffect(() => {
    const target = params.organizationId ?? '';
    if (target === '' || followed.current === target || !organizations.some((entry) => entry.$id === target)) {
      return;
    }
    followed.current = target;
    if (target !== organization?.$id) {
      select(target);
    }
  }, [params.organizationId, organizations, organization, select]);
  // Opened here, from a push or a list, the alert reads as read in the Console inbox too.
  const accountId = useSession().user?.$id;
  useEffect(() => {
    if (accountId !== undefined && params.id) {
      markAlertsRead(accountId, [params.id]).catch(() => undefined);
    }
  }, [accountId, params.id]);
  const client = useQueryClient();
  const key = alertQuery(organizationId, params.id).queryKey;
  // The list usually has it already, so the screen opens filled in and the read only refreshes it. The read runs again
  // whenever the organization's alerts are refreshed, as after acknowledging here, from a menu or from a push.
  const read = useQuery({
    ...alertQuery(organizationId, params.id),
    placeholderData: () =>
      client.getQueryData(alertsQuery(organizationId || null).queryKey)?.find((entry) => entry.$id === params.id),
  });
  const alert = read.data ?? null;
  const error = read.error?.message ?? null;
  const [muting, setMuting] = useState(false);
  // Muted from the push's button, the notification that said so leads here with Undo.
  const [muted, setMuted] = useState(params.outcome === 'muted');
  const monitors = useQuery(monitorsQuery(organizationId || null));
  const names = useProjectNames(organizationId || null);
  // Only an escalating alert needs the organization's escalations, for the name and steps of its own.
  const escalations = useQuery({
    ...escalationsQuery(organizationId || null),
    enabled: organizationId !== '' && !!read.data?.escalationId,
  });
  // Its steps name the people they notified.
  const members = useQuery({
    ...membersQuery(organizationId || null),
    enabled: organizationId !== '' && !!read.data?.escalationId,
  });

  if (alert === null) {
    return (
      <View style={[styles.center, { backgroundColor: palette.background.default }]}>
        <Text style={{ color: palette.foreground.tertiary, textAlign: 'center' }}>{error ?? 'Loading alert…'}</Text>
      </View>
    );
  }

  const firing = alert.status === 'firing';
  const budget = isBudget(alert);
  const project = projectOf(alert);
  const location = budget ? 'Organization budget' : alert.projectName || names.get(project) || project;
  // A link can carry any address, so only one on Appwrite's own hosts is opened.
  const link =
    (params.url && isTrusted(params.url) ? params.url : '') ||
    (budget ? `${consoleUrl}/organization-${organizationId}/billing` : `${consoleUrl}/organization-${organizationId}`);
  const fill = Math.min(ratio(alert, alert.value), 1.25) / 1.25;
  const monitor = findMonitor(monitors.data, alert.monitorId, project);
  const probe = isProbe(alert);
  // The code the target answered with lives on the monitor, so it's only this alert's while the same failure fires.
  const code = firing && monitor?.result === alert.result ? formatCode(alert.type, monitor?.code) : '';
  const escalation = escalationOf(alert);
  const effect =
    escalation === null
      ? null
      : formatEffect(escalation, escalations.data?.find((entry) => entry.$id === escalation.escalationId)?.steps);
  // The monitor decides the probe's check and the note under the threshold, and the escalation and its members the
  // steps and what acknowledging does, so the screen under the title waits for them rather than growing as each lands.
  const settled =
    (monitors.data !== undefined || monitors.isError) &&
    (!alert.escalationId ||
      ((escalations.data !== undefined || escalations.isError) && (members.data !== undefined || members.isError)));

  // The list shows the same alert, so it changes with this screen. A read already on its way would undo the change
  // when it lands, so it's dropped; the acknowledgement asks for a fresh one once the server has answered.
  function change(next: Alert) {
    void client.cancelQueries({ queryKey: key, exact: true });
    client.setQueryData(key, next);
    client.setQueryData(alertsQuery(organizationId).queryKey, (list) =>
      list?.map((entry) => (entry.$id === next.$id ? next : entry)),
    );
  }

  async function unmute() {
    setMuting(true);
    try {
      await unmuteMonitor(params.token ?? '');
      setMuted(false);
      track('monitor_unmuted');
    } catch (caught) {
      Dialog.alert('Couldn’t unmute the monitor', caught instanceof Error ? caught.message : String(caught));
    } finally {
      setMuting(false);
    }
  }

  function confirmMute() {
    Dialog.alert('Mute this monitor?', `You stop getting “${alert?.name}” alerts by notification and email.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Mute',
        style: 'destructive',
        onPress: async () => {
          setMuting(true);
          try {
            await muteMonitor(params.token ?? '');
            setMuted(true);
            track('monitor_muted');
          } catch (caught) {
            Dialog.alert('Couldn’t mute the monitor', caught instanceof Error ? caught.message : String(caught));
          } finally {
            setMuting(false);
          }
        },
      },
    ]);
  }

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      style={{ backgroundColor: palette.background.default }}
      contentContainerStyle={[styles.content, layout.reading]}>
      <Stack.Title>{firing ? 'Firing' : 'Resolved'}</Stack.Title>
      <View style={styles.hero}>
        <View style={styles.pills}>
          <StatusPill status={alert.status} />
          <StatusPill status={severityOf(alert)} />
          {budget && <StatusPill status="budget" />}
          {probe && <StatusPill status={alert.type as ProbeType} />}
        </View>
        <Text style={[styles.name, { color: palette.foreground.primary }]}>{alert.name}</Text>
        <Text style={[styles.location, { color: palette.foreground.secondary }]}>{location}</Text>
      </View>

      {settled && (
        <>
          {probe ? (
            // A probe compares no metric with a threshold: the reading is what its check found, and the latency.
            <View
              style={[styles.reading, { backgroundColor: palette.surface.card, borderColor: palette.surface.edge }]}>
              <Text style={[styles.label, { color: palette.foreground.secondary }]}>
                {firing ? 'Failing' : 'Failed'}
              </Text>
              <Text style={[styles.result, { color: firing ? palette.foreground.error : palette.foreground.primary }]}>
                {resultLabel(alert.result)}
              </Text>
              <Text style={[styles.threshold, { color: palette.foreground.secondary }]}>
                {[
                  ...(firing ? [code, formatLatency(alert.value)] : ['Passing again']),
                  // When the probe last ran, which the monitor keeps: the alert itself only knows when it opened.
                  monitor?.evaluatedAt ? `checked ${formatAgo(monitor.evaluatedAt)}` : '',
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </Text>
            </View>
          ) : (
            <View
              style={[styles.reading, { backgroundColor: palette.surface.card, borderColor: palette.surface.edge }]}>
              <Text style={[styles.label, { color: palette.foreground.secondary }]}>
                {firing ? 'Now' : 'Latest'} · {metricLabel(alert)}
              </Text>
              <Text
                style={[
                  styles.value,
                  {
                    color: !firing
                      ? palette.foreground.primary
                      : budget
                        ? palette.severity.warning.foreground
                        : palette.foreground.error,
                  },
                ]}>
                {formatValue(alert, alert.value)}
              </Text>
              <Text style={[styles.threshold, { color: palette.foreground.secondary }]}>
                peak {formatValue(alert, alert.peak)}
              </Text>
              <View style={[styles.track, { backgroundColor: palette.surface.raised }]}>
                <View
                  style={[
                    styles.fill,
                    {
                      width: `${fill * 100}%`,
                      backgroundColor: !firing
                        ? palette.foreground.tertiary
                        : budget
                          ? palette.chart.severity.warning
                          : palette.foreground.error,
                    },
                  ]}
                />
                <View style={[styles.mark, { backgroundColor: palette.foreground.primary }]} />
              </View>
              <ThresholdLine
                monitor={monitor}
                alert={alert}
                status={monitors.status}
                organizationId={organizationId}
                path="/alerts/:id"
              />
            </View>
          )}

          {probe && monitor !== undefined && <ProbeCheck monitor={monitor} firing={firing} />}

          {/* What fired comes first; then taking it on, and who else hears about it. */}
          <Acknowledgement alert={alert} organizationId={organizationId} onChange={change} note={effect} />

          {escalation !== null && (
            <AlertEscalationSection
              escalation={escalation}
              escalations={escalations.data}
              organizationId={organizationId}
            />
          )}

          {project !== '' && !probe && <AlertHistory alert={alert} project={project} organizationId={organizationId} />}

          <Section title="Details">
            <Row title="Location" value={location} />
            {!budget && project !== '' && <Row title="Project ID" value={project} />}
            <Row title="Started" value={formatDateTime(alert.$createdAt)} />
            {!firing && alert.acknowledgedAt && (
              <Row
                title="Acknowledged"
                value={`${formatAcknowledger(alert)}, ${formatDateTime(alert.acknowledgedAt)}`}
              />
            )}
            {firing && <Row title="Firing for" value={formatDuration(alert.$createdAt, new Date().toISOString())} />}
            {alert.resolvedAt != null && <Row title="Resolved" value={formatDateTime(alert.resolvedAt)} />}
            {alert.resolvedAt != null && (
              <Row title="Fired for" value={formatDuration(alert.$createdAt, alert.resolvedAt)} />
            )}
            <Row title="Announced" value={alert.notifications === 1 ? 'Once' : `${alert.notifications} times`} />
          </Section>

          <View style={styles.actions}>
            {project !== '' && (
              <Button
                title="View project"
                variant="secondary"
                icon={{ ios: 'square.stack.3d.up', android: 'layers' }}
                onPress={() =>
                  router.navigate({ pathname: '/projects/[id]', params: { id: project } }, { withAnchor: true })
                }
              />
            )}
            <Button
              title="Open in console"
              icon={{ ios: 'safari', android: 'open_in_new' }}
              onPress={() => openConsole(link)}
            />
            {params.token && muted ? (
              <View style={styles.muted}>
                <Text style={[styles.footer, { color: palette.foreground.secondary }]}>
                  Monitor muted. You won’t get its alerts by notification or email.
                </Text>
                <Button
                  title="Unmute this monitor"
                  variant="secondary"
                  icon={{ ios: 'bell', android: 'notifications' }}
                  loading={muting}
                  onPress={unmute}
                />
              </View>
            ) : params.token ? (
              <Button
                title="Mute this monitor"
                icon={{ ios: 'bell.slash', android: 'notifications_off' }}
                variant="destructive"
                loading={muting}
                onPress={confirmMute}
              />
            ) : (
              <Text style={[styles.footer, { color: palette.foreground.tertiary }]}>
                Mute a monitor from one of its push notifications, or change who it notifies in the console.
              </Text>
            )}
          </View>
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: space.l,
  },
  content: {
    padding: space.l,
    gap: space.xl,
    paddingBottom: space.xxl * 2,
  },
  hero: {
    gap: space.s,
    paddingHorizontal: space.xxs,
  },
  pills: {
    flexDirection: 'row',
    gap: space.xs,
  },
  name: {
    fontFamily: fonts.brand,
    fontWeight: '500',
    fontSize: 30,
    letterSpacing: -0.6,
  },
  location: {
    fontSize: 16,
  },
  reading: {
    padding: space.xl,
    gap: space.xxs,
    borderRadius: radius.l,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
  },
  label: {
    fontSize: 15,
    fontWeight: '500',
  },
  value: {
    fontFamily: fonts.brand,
    fontWeight: '500',
    fontSize: 44,
    letterSpacing: -1,
  },
  result: {
    fontFamily: fonts.brand,
    fontWeight: '500',
    fontSize: 28,
    letterSpacing: -0.5,
    marginVertical: space.xxs,
  },
  threshold: {
    fontSize: 15,
    fontVariant: ['tabular-nums'],
  },
  track: {
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
    marginTop: space.m,
  },
  fill: {
    height: 6,
    borderRadius: 3,
  },
  mark: {
    position: 'absolute',
    left: '80%',
    width: 2,
    top: 0,
    bottom: 0,
    opacity: 0.4,
  },
  actions: {
    gap: space.m,
  },
  muted: {
    gap: space.m,
  },
  footer: {
    fontSize: 13,
    lineHeight: 18,
    textAlign: 'center',
    paddingHorizontal: space.l,
  },
});
