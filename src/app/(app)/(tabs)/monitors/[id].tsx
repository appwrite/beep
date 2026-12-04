import { useQuery } from '@tanstack/react-query';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert as Dialog, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { monitorConsoleUrl } from '@/alerts/console';
import {
  formatAgo,
  formatDateTime,
  formatDuration,
  formatRoles,
  formatShort,
  formatValue,
  formatWatched,
  formatWindow,
  isGauge,
} from '@/alerts/format';
import { conditionOf, findMonitor, isBudget, type Monitor, projectOf } from '@/alerts/model';
import { formatCode, formatInterval, formatProbeReading, isProbe, type ProbeType, resultLabel } from '@/alerts/probe';
import { ProbeCheck } from '@/alerts/probe-check';
import { monitorHistoryQuery, monitorsQuery, recentAlertsQuery } from '@/alerts/queries';
import { severityOf } from '@/alerts/severity';
import { height as chartHeight, ThresholdChart } from '@/alerts/threshold-chart';
import { ThresholdLine } from '@/alerts/threshold-line';
import { UptimeStrip } from '@/alerts/uptime-strip';
import { useMonitorUpdate } from '@/alerts/use-monitor-update';
import { track } from '@/analytics/tracker';
import { isForbidden, isUnavailable, openConsole } from '@/appwrite/client';
import { Row, Section } from '@/components/section';
import { StatusPill } from '@/components/status-pill';
import { formatClearing } from '@/escalations/model';
import { escalationsQuery } from '@/escalations/queries';
import { useOrganization } from '@/organizations/context';
import { projectsQuery } from '@/projects/api';
import { fonts, radius, space } from '@/theme/tokens';
import { useLayout } from '@/theme/use-layout';
import { usePalette } from '@/theme/use-palette';

type Params = { id: string; organizationId?: string; projectId?: string };

/** How many of a monitor's recent alerts the screen lists; the rest are on the Alerts tab. */
const listed = 5;

/**
 * A monitor: how close it is to firing, what it did lately, and the changes people make from a phone: its threshold,
 * on the line under the reading as on its alerts, whether it runs and its escalation. Everything else is edited in the
 * console. Budget monitors come from billing, so they only read.
 */
export default function MonitorDetail() {
  const palette = usePalette();
  const layout = useLayout();
  const params = useLocalSearchParams<Params>();
  const { organization } = useOrganization();
  // A link from outside the app may leave the organization out; the one the app has open stands in.
  const organizationId = params.organizationId || organization?.$id || '';
  const id = params.id;
  const monitors = useQuery(monitorsQuery(organizationId));
  const projects = useQuery(projectsQuery(organizationId));
  const recent = useQuery(recentAlertsQuery(organizationId));
  const monitor = findMonitor(monitors.data, id, params.projectId);
  const project = projects.data?.find((entry) => entry.id === monitor?.projectId) ?? null;
  const usage = monitor !== undefined && !isBudget(monitor) && !isProbe(monitor);
  const history = useQuery(monitorHistoryQuery(usage ? project : null, monitor));
  const escalations = useQuery(escalationsQuery(organizationId));
  const update = useMonitorUpdate(organizationId);
  const [pausing, setPausing] = useState(false);
  // The recent alerts decide the uptime strip, the note under the threshold and the list, and the escalations the name
  // in the Settings row, so the screen under the title waits for them rather than growing in steps as each part learns
  // its size.
  const settled =
    (recent.data !== undefined || recent.isError) &&
    (!monitor?.escalationId || escalations.data !== undefined || escalations.isError);

  if (monitor === undefined) {
    return (
      <View style={[styles.center, { backgroundColor: palette.background.default }]}>
        <Text style={{ color: palette.foreground.tertiary, textAlign: 'center' }}>
          {monitors.isError
            ? monitors.error.message
            : monitors.isLoading
              ? 'Loading monitor…'
              : 'This monitor no longer exists.'}
        </Text>
      </View>
    );
  }

  const budget = isBudget(monitor);
  const probe = isProbe(monitor);
  const firing = monitor.enabled && monitor.status === 'firing';
  const alerts = (recent.data ?? [])
    .filter((alert) => alert.monitorId === monitor.$id && [projectOf(monitor), ''].includes(projectOf(alert)))
    .sort((a, b) => b.$createdAt.localeCompare(a.$createdAt));
  const where = budget ? 'Organization' : (project?.name ?? monitor.projectId);
  // A server from before escalations sends no `escalationId` and has no route to list them; the row has nothing to do.
  const escalates = monitor.escalationId !== undefined && !(escalations.isError && isUnavailable(escalations.error));
  const escalation = monitor.escalationId
    ? (escalations.data?.find((entry) => entry.$id === monitor.escalationId)?.name ?? 'Escalation')
    : null;

  async function togglePause(target: Monitor) {
    const enabled = !target.enabled;
    setPausing(true);
    try {
      await update(target, { enabled });
      track(enabled ? 'monitor_resumed' : 'monitor_paused', { path: '/monitors/:id' });
    } catch (caught) {
      if (isForbidden(caught)) {
        Dialog.alert(`You can’t ${enabled ? 'resume' : 'pause'} monitors`, `Ask an owner of ${where} to change it.`);
      } else {
        Dialog.alert(
          `Couldn’t ${enabled ? 'resume' : 'pause'} the monitor`,
          caught instanceof Error ? caught.message : String(caught),
        );
      }
    } finally {
      setPausing(false);
    }
  }

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      style={{ backgroundColor: palette.background.default }}
      contentContainerStyle={[styles.content, layout.reading]}>
      <Stack.Title>Monitor</Stack.Title>
      <View style={styles.hero}>
        <View style={styles.pills}>
          <StatusPill status={firing ? 'firing' : monitor.enabled ? 'watching' : 'paused'} />
          <StatusPill status={severityOf(monitor)} />
          {probe && <StatusPill status={monitor.type as ProbeType} />}
        </View>
        <Text style={[styles.name, { color: palette.foreground.primary }]}>{budget ? 'Budget' : monitor.name}</Text>
        <Text style={[styles.location, { color: palette.foreground.secondary }]}>
          {budget ? `${where} · ${monitor.name}` : where}
        </Text>
      </View>

      {settled && (
        <>
          <Reading monitor={monitor}>
            {probe ? (
              <UptimeStrip alerts={alerts} since={monitor.$createdAt} />
            ) : usage ? (
              // The chart's height from the start, as its readings load after the monitor and its project.
              <View style={[styles.chart, { height: chartHeight }]}>
                {(history.data?.length ?? 0) > 1 ? (
                  <ThresholdChart
                    points={history.data ?? []}
                    current={conditionOf(monitor).threshold}
                    format={(reading) => formatShort(conditionOf(monitor), reading)}
                  />
                ) : (
                  history.fetchStatus === 'idle' && (
                    <Text style={[styles.empty, { color: palette.foreground.tertiary }]}>
                      {history.isError ? 'Couldn’t load the readings.' : 'Not enough readings to chart yet.'}
                    </Text>
                  )
                )}
              </View>
            ) : null}
            {!probe && (
              <ThresholdLine
                monitor={monitor}
                alert={alerts.find((alert) => alert.status === 'firing')}
                status="success"
                organizationId={organizationId}
                path="/monitors/:id"
              />
            )}
          </Reading>

          {!budget && (
            <Section>
              <Row
                title={monitor.enabled ? 'Pause monitor' : 'Resume monitor'}
                icon={
                  monitor.enabled
                    ? { ios: 'pause.fill', android: 'pause' }
                    : { ios: 'play.fill', android: 'play_arrow' }
                }
                onPress={() => (pausing ? undefined : togglePause(monitor))}
                accessory={pausing ? <ActivityIndicator /> : null}
              />
              {escalates && (
                <Row
                  title="Escalation"
                  icon={{ ios: 'person.3.sequence', android: 'campaign' }}
                  value={escalation ?? 'None'}
                  onPress={() =>
                    router.push({
                      pathname: '/escalations/assign',
                      params: { organizationId, monitorId: monitor.$id, projectId: monitor.projectId },
                    })
                  }
                />
              )}
            </Section>
          )}

          <Section title="Recent alerts">
            {alerts.length === 0 ? (
              <Row title={recent.isLoading ? 'Loading…' : 'Hasn’t fired in 30 days'} />
            ) : (
              alerts
                .slice(0, listed)
                .map((alert) => (
                  <Row
                    key={alert.$id}
                    title={formatDateTime(alert.$createdAt)}
                    subtitle={probe ? resultLabel(alert.result) : `peak ${formatValue(alert, alert.peak)}`}
                    value={alert.resolvedAt == null ? 'Firing' : formatDuration(alert.$createdAt, alert.resolvedAt)}
                    onPress={() => router.push({ pathname: '/alerts/[id]', params: { id: alert.$id, organizationId } })}
                  />
                ))
            )}
          </Section>

          {probe && <ProbeCheck monitor={monitor} firing={firing} />}
          {!budget && (
            <Section title="Settings">
              {usage &&
                (isGauge(conditionOf(monitor).metric) || monitor.window <= 0 ? (
                  <Row title="Compares" value="Latest reading" />
                ) : (
                  <Row title="Adds up" value={formatWindow(monitor.window)} />
                ))}
              {escalation === null ? (
                <Row title="Notifies" value={formatRoles(monitor.notify)} />
              ) : (
                <Row title="Notifies" value={escalation} subtitle={formatClearing(monitor.notify)} />
              )}
              <Row title="Repeats after" value={formatWindow(monitor.cooldown)} />
            </Section>
          )}

          <View style={styles.footer}>
            {budget && (
              <Text style={[styles.note, { color: palette.foreground.tertiary }]}>
                Budget alerts come from your billing settings.
              </Text>
            )}
            <Pressable
              accessibilityRole="link"
              hitSlop={space.m}
              onPress={() => openConsole(monitorConsoleUrl(monitor, organizationId))}
              style={({ pressed }) => pressed && styles.pressed}>
              <Text style={[styles.link, { color: palette.foreground.accent }]}>
                {budget ? 'Change them in billing' : 'Edit in console'}
              </Text>
            </Pressable>
          </View>
        </>
      )}
    </ScrollView>
  );
}

/** The reading that decides firing, the threshold under it and how close it is, or what a probe's last check found. */
function Reading({ monitor, children }: { monitor: Monitor; children: React.ReactNode }) {
  const palette = usePalette();
  const probe = isProbe(monitor);
  const budget = isBudget(monitor);
  const condition = conditionOf(monitor);
  const failing = probe && monitor.enabled && !!monitor.result && monitor.result !== 'ok';
  const color = !monitor.enabled
    ? palette.foreground.tertiary
    : failing || (monitor.status === 'firing' && !probe)
      ? budget
        ? palette.severity.warning.foreground
        : palette.foreground.error
      : palette.foreground.primary;

  let label: string;
  let value: string;
  let detail: string;
  let share: number | null = null;
  if (probe) {
    label = monitor.evaluatedAt ? `Last check · ${formatAgo(monitor.evaluatedAt)}` : 'Last check';
    value = formatProbeReading(monitor);
    detail = [
      monitor.enabled && monitor.result ? formatCode(monitor.type, monitor.code) : '',
      monitor.interval ? `every ${formatInterval(monitor.interval)}` : '',
    ]
      .filter(Boolean)
      .join(' · ');
  } else {
    label = budget ? 'This month · Budget used' : `Now · ${formatWatched(monitor)}`;
    value = monitor.value == null ? 'No reading yet' : formatValue(condition, monitor.value);
    const above = !condition.comparator.startsWith('less') && condition.threshold > 0;
    share = above && monitor.value != null ? monitor.value / condition.threshold : null;
    // The threshold itself is on the line under the reading, with the way to change it.
    detail = share === null || budget ? '' : `${Math.round(share * 100)}% of the threshold`;
  }

  return (
    <View style={[styles.reading, { backgroundColor: palette.surface.card, borderColor: palette.surface.edge }]}>
      <Text style={[styles.label, { color: palette.foreground.secondary }]}>{label}</Text>
      <Text style={[probe || monitor.value == null ? styles.result : styles.value, { color }]}>
        {monitor.enabled || !probe ? value : 'Paused'}
      </Text>
      {!!detail && <Text style={[styles.detail, { color: palette.foreground.secondary }]}>{detail}</Text>}
      {share !== null && (
        <View style={[styles.track, { backgroundColor: palette.surface.raised }]}>
          <View
            style={[
              styles.fill,
              {
                width: `${Math.min(share, 1) * 100}%`,
                backgroundColor:
                  share < 1
                    ? palette.foreground.tertiary
                    : budget
                      ? palette.chart.severity.warning
                      : palette.foreground.error,
              },
            ]}
          />
        </View>
      )}
      {children}
    </View>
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
  detail: {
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
  chart: {
    marginTop: space.l,
    justifyContent: 'center',
  },
  empty: {
    fontSize: 13,
    textAlign: 'center',
  },
  footer: {
    alignItems: 'center',
    gap: space.xs,
  },
  note: {
    fontSize: 13,
    textAlign: 'center',
  },
  link: {
    fontSize: 15,
    fontWeight: '500',
  },
  pressed: {
    opacity: 0.6,
  },
});
