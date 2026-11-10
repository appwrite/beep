import { useQueryClient } from '@tanstack/react-query';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert as Dialog, ScrollView, StyleSheet, Text, View } from 'react-native';

import { getAlert, muteMonitor } from '@/alerts/api';
import { comparatorSymbol, formatDateTime, formatDuration, formatValue, metricLabel, ratio } from '@/alerts/format';
import { AlertHistory } from '@/alerts/history';
import { type Alert, isBudget, projectOf } from '@/alerts/model';
import { alertsQuery } from '@/alerts/queries';
import { track } from '@/analytics/tracker';
import { useOrganization } from '@/organizations/context';
import { consoleUrl, openConsole } from '@/appwrite/client';
import { Button } from '@/components/button';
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
};

export default function AlertDetail() {
  const palette = usePalette();
  const layout = useLayout();
  const params = useLocalSearchParams<Params>();
  const { organization } = useOrganization();
  const organizationId = params.organizationId || organization?.$id || '';
  const client = useQueryClient();
  // The list usually has it already, so the screen opens filled in and the read below only refreshes it.
  const [alert, setAlert] = useState<Alert | null>(
    () =>
      client.getQueryData(alertsQuery(organizationId || null).queryKey)?.find((entry) => entry.$id === params.id) ??
      null,
  );
  const [error, setError] = useState<string | null>(null);
  const [muting, setMuting] = useState(false);
  const [muted, setMuted] = useState(false);

  useEffect(() => {
    if (organizationId === '') {
      return;
    }
    getAlert(organizationId, params.id)
      .then(setAlert)
      .catch((caught: Error) => setError(caught.message));
  }, [organizationId, params.id]);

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
  const location = budget ? 'Organization budget' : alert.projectName || project;
  const link =
    params.url ||
    (budget ? `${consoleUrl}/organization-${organizationId}/billing` : `${consoleUrl}/organization-${organizationId}`);
  const fill = Math.min(ratio(alert, alert.value), 1.25) / 1.25;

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
          {alert.critical && <StatusPill status="critical" />}
          {budget && <StatusPill status="budget" />}
        </View>
        <Text style={[styles.name, { color: palette.foreground.primary }]}>{alert.name}</Text>
        <Text style={[styles.location, { color: palette.foreground.secondary }]}>{location}</Text>
      </View>

      <View
        style={[styles.reading, { backgroundColor: palette.background.primary, borderColor: palette.border.neutral }]}>
        <Text style={[styles.label, { color: palette.foreground.tertiary }]}>
          {firing ? 'Now' : 'Latest'} · {metricLabel(alert)}
        </Text>
        <Text style={[styles.value, { color: firing ? palette.foreground.error : palette.foreground.primary }]}>
          {formatValue(alert, alert.value)}
        </Text>
        <Text style={[styles.threshold, { color: palette.foreground.secondary }]}>
          {comparatorSymbol(alert)} {formatValue(alert, alert.threshold)} threshold · peak{' '}
          {formatValue(alert, alert.peak)}
        </Text>
        <View style={[styles.track, { backgroundColor: palette.background.neutralWeak }]}>
          <View
            style={[
              styles.fill,
              {
                width: `${fill * 100}%`,
                backgroundColor: firing ? palette.foreground.error : palette.foreground.tertiary,
              },
            ]}
          />
          <View style={[styles.mark, { backgroundColor: palette.foreground.primary }]} />
        </View>
      </View>

      {project !== '' && <AlertHistory alert={alert} project={project} organizationId={organizationId} />}

      <Section title="Details">
        <Row title="Location" value={location} />
        {!budget && project !== '' && <Row title="Project ID" value={project} />}
        <Row title="Started" value={formatDateTime(alert.$createdAt)} />
        {alert.resolvedAt !== null && <Row title="Resolved" value={formatDateTime(alert.resolvedAt)} />}
        {alert.resolvedAt !== null && (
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
            onPress={() => router.navigate({ pathname: '/projects/[id]', params: { id: project } })}
          />
        )}
        <Button
          title="Open in console"
          icon={{ ios: 'safari', android: 'open_in_new' }}
          onPress={() => openConsole(link)}
        />
        {params.token ? (
          <Button
            title={muted ? 'Monitor muted' : 'Mute this monitor'}
            icon={{ ios: 'bell.slash', android: 'notifications_off' }}
            variant="destructive"
            loading={muting}
            disabled={muted}
            onPress={confirmMute}
          />
        ) : (
          <Text style={[styles.footer, { color: palette.foreground.tertiary }]}>
            Mute a monitor from one of its push notifications, or change who it notifies in the console.
          </Text>
        )}
      </View>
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
    letterSpacing: -0.4,
  },
  location: {
    fontSize: 16,
  },
  reading: {
    padding: space.l,
    gap: space.xs,
    borderRadius: radius.l,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
  },
  label: {
    fontFamily: fonts.mono,
    fontSize: 12,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  value: {
    fontFamily: fonts.brand,
    fontWeight: '500',
    fontSize: 44,
    letterSpacing: -1,
  },
  threshold: {
    fontFamily: fonts.mono,
    fontSize: 14,
  },
  track: {
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
    marginTop: space.s,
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
  footer: {
    fontSize: 13,
    lineHeight: 18,
    textAlign: 'center',
    paddingHorizontal: space.l,
  },
});
