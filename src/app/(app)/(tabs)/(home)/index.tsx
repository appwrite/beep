import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';

import { AlertRow } from '@/alerts/alert-row';
import { alertsQuery, monitorsQuery } from '@/alerts/queries';
import { Card } from '@/components/card';
import { Heading, Label } from '@/components/label';
import { Offline } from '@/components/offline';
import { Row, Section } from '@/components/section';
import { isAcknowledged, isUnhandled, projectOf } from '@/alerts/model';
import { consoleUrl, openConsole } from '@/appwrite/client';
import { useSession } from '@/auth/session';
import { useOrganization } from '@/organizations/context';
import { OrganizationPicker, ScreenToolbar } from '@/organizations/header';
import { projectsQuery, regionName } from '@/projects/api';
import { ProjectCard, ProjectRow } from '@/projects/project-row';
import { PermissionCard } from '@/push/permission-card';
import { statusLabel, statusPage, statusQuery } from '@/status/api';
import { fonts, space } from '@/theme/tokens';
import { useLayout } from '@/theme/use-layout';
import { usePalette } from '@/theme/use-palette';
import { updatesQuery } from '@/updates/api';
import { useUnread } from '@/updates/seen';
import { UpdatePlaceholder, UpdateRow } from '@/updates/update-row';
import { bytes, compact } from '@/usage/format';
import { MetricCard } from '@/usage/metric-card';
import type { OrganizationMetric } from '@/usage/organization';
import { organizationUsageQuery } from '@/usage/queries';
import { TrendCard } from '@/usage/trend-card';

/** Home holds the space of what's still loading, so nothing already on screen moves when it arrives. */
/** Bandwidth leads the usage card as its chart; these sit under it as tiles. */
const tileLabels = ['Executions', 'Storage', 'Users'];
const projectSlots = ['first', 'second', 'third'];
/** Usage fans out to every project's region, so a large organization can take a while before anything shows. */
const slowAfter = 2_000;

/** Is anything wrong, how is usage going, and what's new: in that order. */
export default function Home() {
  const palette = usePalette();
  const layout = useLayout();
  const client = useQueryClient();
  const { organization, loaded, error: organizationError } = useOrganization();
  const organizationId = organization?.$id ?? null;

  const alerts = useQuery(alertsQuery(organizationId));
  const monitors = useQuery(monitorsQuery(organizationId));
  const status = useQuery(statusQuery);
  const usage = useQuery(organizationUsageQuery(organizationId));
  const projects = useQuery(projectsQuery(organizationId));
  const updates = useQuery(updatesQuery);
  const { isUnread } = useUnread();

  const session = useSession();
  // Saved alerts that couldn't be refreshed are as old as their last fetch.
  const offline = session.offline || (alerts.isError && alerts.data !== undefined);

  const [refreshing, setRefreshing] = useState(false);
  async function refresh() {
    setRefreshing(true);
    await Promise.all([session.offline && session.refresh(), client.refetchQueries({ type: 'active' })]);
    setRefreshing(false);
  }

  // Acknowledged alerts still fire, but someone has them, so they leave the count and the list.
  const firing = (alerts.data ?? []).filter(isUnhandled);
  const acknowledged = (alerts.data ?? []).filter(isAcknowledged).length;
  const critical = firing.filter((alert) => alert.critical).length;
  // Nothing has fired either way; only the monitors tell whether anything is watching.
  const unset = firing.length === 0 && acknowledged === 0 && monitors.data?.length === 0;
  const quiet = unset ? 'No alerts set yet' : acknowledged > 0 ? `${acknowledged} acknowledged` : 'All clear';
  const detail = [
    critical > 0 && `${critical} critical`,
    firing.length > 0 && acknowledged > 0 && `${acknowledged} acknowledged`,
  ]
    .filter(Boolean)
    .join(' · ');
  const incident = status.data?.incidents[0];

  const names = new Map((projects.data ?? []).map((project) => [project.id, project]));
  const top = [...(usage.data?.projects ?? [])].sort((a, b) => b.bandwidth - a.bandwidth).slice(0, 3);

  const usageLoading = usage.data === undefined && !usage.isError;
  // The organization whose usage has been loading long enough to say so; a new one starts the wait again.
  const [slow, setSlow] = useState<string | null>(null);
  useEffect(() => {
    if (!usageLoading) {
      return;
    }
    const timer = setTimeout(() => setSlow(organizationId), slowAfter);
    return () => clearTimeout(timer);
  }, [usageLoading, organizationId]);
  const regions = new Set((projects.data ?? []).map((project) => project.region)).size;
  const updatesLoading = updates.data === undefined && !updates.isError;
  const card = (metric: OrganizationMetric) => (
    <MetricCard
      key={metric.label}
      label={metric.label}
      value={metric.unit === 'bytes' ? bytes(metric.total) : compact(metric.total)}
      values={metric.points.map((point) => point.value)}
      onPress={() => router.push({ pathname: '/usage/[metric]', params: { metric: metric.id } })}
    />
  );
  const bandwidth = usage.data?.metrics[0];

  // One structure at every width, so a window that widens or a Duo that opens lays the same cards out in columns.
  const usageSection = (
    <View style={styles.block}>
      <Heading>Usage this cycle</Heading>
      <TrendCard
        metric={bandwidth}
        onPress={
          bandwidth === undefined
            ? undefined
            : () => router.push({ pathname: '/usage/[metric]', params: { metric: bandwidth.id } })
        }>
        <View style={styles.tiles}>
          {/* One tile per slot throughout, so each heartbeat hands off to its own numbers. */}
          {tileLabels.map((label) => {
            const metric = usage.data?.metrics.find((entry) => entry.label === label);
            return metric === undefined ? (
              <MetricCard
                key={label}
                label={label}
                value={label === 'Storage' && usage.data !== undefined ? bytes(usage.data.storage) : ' '}
                loading={usageLoading}
                // Storage has a total but no daily trend to chart, so it opens the console's usage page instead.
                onPress={
                  label === 'Storage' && usage.data !== undefined
                    ? () => openConsole(`${consoleUrl}/organization-${organizationId}/usage`)
                    : undefined
                }
              />
            ) : (
              card(metric)
            );
          })}
        </View>
      </TrendCard>
      {usageLoading && organizationId !== null && slow === organizationId && (
        <Text accessibilityLiveRegion="polite" style={[styles.note, { color: palette.foreground.tertiary }]}>
          {regions > 1 ? `Loading usage across ${regions} regions…` : 'Still loading usage…'}
        </Text>
      )}
      {usage.isError && usage.data === undefined && (
        <Text style={[styles.note, { color: palette.foreground.tertiary }]}>Couldn’t load usage. Pull to retry.</Text>
      )}
    </View>
  );

  if (loaded && organization === null) {
    return (
      <View style={[styles.center, { backgroundColor: palette.background.default }]}>
        <ScreenToolbar organizations={false} />
        <Text style={[styles.empty, { color: palette.foreground.tertiary }]}>
          {organizationError?.message ?? 'This account has no organizations yet. Create one in the console.'}
        </Text>
      </View>
    );
  }

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      style={{ backgroundColor: palette.background.default }}
      contentContainerStyle={[styles.content, layout.dashboard]}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}>
      <ScreenToolbar />
      <OrganizationPicker />
      {offline && <Offline since={alerts.dataUpdatedAt} />}

      <View style={layout.wide ? styles.row : styles.stack}>
        <Card
          style={layout.wide && styles.side}
          label={firing.length === 0 ? quiet : `${firing.length} firing${detail === '' ? '' : `, ${detail}`}`}
          onPress={() => router.navigate('/alerts')}>
          <Label>Alerts</Label>
          <View style={styles.health}>
            <SymbolView
              name={
                unset
                  ? { ios: 'bell.slash', android: 'notifications_off' }
                  : firing.length === 0
                    ? { ios: 'checkmark.circle.fill', android: 'check_circle' }
                    : { ios: 'exclamationmark.triangle.fill', android: 'warning' }
              }
              size={24}
              tintColor={
                unset || offline || (firing.length === 0 && acknowledged > 0)
                  ? palette.foreground.tertiary
                  : firing.length === 0
                    ? palette.foreground.success
                    : palette.foreground.error
              }
            />
            <Text style={[styles.healthTitle, { color: palette.foreground.primary }]}>
              {alerts.data === undefined || (firing.length === 0 && monitors.isLoading)
                ? ' '
                : firing.length === 0
                  ? quiet
                  : `${firing.length} firing`}
            </Text>
            {detail !== '' && (
              <Text style={[styles.healthDetail, { color: palette.foreground.secondary }]}>{detail}</Text>
            )}
          </View>
        </Card>

        <Card
          label={`Appwrite Cloud: ${incident?.title ?? statusLabel(status.data)}`}
          onPress={() => WebBrowser.openBrowserAsync(statusPage)}
          style={[styles.status, layout.wide && styles.side]}>
          <View
            style={[
              styles.dot,
              {
                backgroundColor:
                  status.data?.state === 'operational' && incident === undefined
                    ? palette.foreground.success
                    : palette.foreground.warning,
              },
            ]}
          />
          <Text style={[styles.statusText, { color: palette.foreground.secondary }]} numberOfLines={1}>
            Appwrite Cloud · {incident?.title ?? statusLabel(status.data)}
          </Text>
        </Card>
      </View>

      <PermissionCard />

      {layout.wide ? (
        <>
          <View style={styles.row}>
            <View style={styles.main}>{usageSection}</View>
            <View style={[styles.side, styles.block]}>
              <Heading>Firing now</Heading>
              {firing.length === 0 ? (
                <Card>
                  <Text style={[styles.note, { color: palette.foreground.secondary }]}>
                    {alerts.isError
                      ? 'Couldn’t load alerts. Pull to retry.'
                      : alerts.data === undefined
                        ? 'Loading alerts…'
                        : 'Nothing is firing.'}
                  </Text>
                </Card>
              ) : (
                firing.slice(0, 3).map((alert) => (
                  <AlertRow
                    key={alert.$id}
                    alert={alert}
                    inset={false}
                    onPress={() =>
                      router.navigate({
                        pathname: '/alerts/[id]',
                        params: { id: alert.$id, organizationId: organizationId ?? '' },
                      })
                    }
                  />
                ))
              )}
            </View>
          </View>
          <View style={styles.row}>
            <View style={[styles.side, styles.block]}>
              <Heading>Top projects</Heading>
              {usageLoading && projectSlots.map((slot) => <ProjectCard key={slot} name=" " detail=" " loading />)}
              {top.map((share) => {
                const project = names.get(share.projectId);
                return project === undefined ? (
                  <ProjectCard
                    key={share.projectId}
                    id={share.projectId}
                    name={share.projectId}
                    detail={`${bytes(share.bandwidth)} bandwidth`}
                  />
                ) : (
                  <ProjectRow
                    key={project.id}
                    project={project}
                    firing={firing.filter((alert) => projectOf(alert) === project.id).length}
                  />
                );
              })}
            </View>
            <View style={[styles.side, styles.block]}>
              <Heading>Latest from Appwrite</Heading>
              {updatesLoading && projectSlots.slice(0, 2).map((slot) => <UpdatePlaceholder key={slot} />)}
              {(updates.data ?? []).slice(0, 2).map((update) => (
                <UpdateRow key={update.slug} update={update} unread={isUnread(update)} />
              ))}
            </View>
          </View>
        </>
      ) : (
        <>
          {usageSection}
          {(usageLoading || top.length > 0) && (
            <View style={styles.block}>
              <Heading>Top projects</Heading>
              <Section>
                {usageLoading && projectSlots.map((slot) => <Row key={slot} title=" " subtitle=" " />)}
                {top.map((share) => {
                  const project = names.get(share.projectId);
                  return (
                    <Row
                      key={share.projectId}
                      title={project?.name ?? share.projectId}
                      subtitle={`${project === undefined ? '' : `${regionName(project.region)} · `}${bytes(share.bandwidth)} bandwidth`}
                      onPress={() => router.navigate({ pathname: '/projects/[id]', params: { id: share.projectId } })}
                    />
                  );
                })}
              </Section>
            </View>
          )}

          {(updatesLoading || updates.data?.[0] !== undefined) && (
            <View style={styles.block}>
              <Heading>Latest from Appwrite</Heading>
              {updates.data?.[0] === undefined ? (
                <UpdatePlaceholder />
              ) : (
                <UpdateRow update={updates.data[0]} unread={isUnread(updates.data[0])} />
              )}
            </View>
          )}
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
    padding: space.xxl,
  },
  empty: {
    textAlign: 'center',
    fontSize: 15,
  },
  content: {
    padding: space.l,
    gap: space.m,
    paddingBottom: space.xxl,
  },
  health: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.s,
    marginTop: space.xxs,
  },
  healthTitle: {
    fontFamily: fonts.brand,
    fontWeight: '500',
    fontSize: 28,
    letterSpacing: -0.6,
  },
  healthDetail: {
    fontSize: 15,
    marginLeft: 'auto',
  },
  status: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.s,
    paddingVertical: space.m,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  statusText: {
    flex: 1,
    fontSize: 14,
  },
  block: {
    gap: space.m,
    marginTop: space.m,
  },
  tiles: {
    flexDirection: 'row',
    gap: space.s,
  },
  row: {
    flexDirection: 'row',
    gap: space.m,
  },
  stack: {
    gap: space.m,
  },
  side: {
    flex: 1,
    flexBasis: 0,
  },
  main: {
    flex: 2,
    flexBasis: 0,
  },
  note: {
    fontSize: 13,
    paddingHorizontal: space.l,
  },
});
