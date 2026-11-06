import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';

import { AlertRow } from '@/alerts/alert-row';
import { alertsQuery } from '@/alerts/queries';
import { Card } from '@/components/card';
import { Freshness } from '@/components/freshness';
import { Label } from '@/components/label';
import { Row, Section } from '@/components/section';
import { projectOf } from '@/alerts/model';
import { useOrganization } from '@/organizations/context';
import { OrganizationPicker, ScreenToolbar } from '@/organizations/header';
import { projectsQuery, regionName } from '@/projects/api';
import { ProjectRow } from '@/projects/project-row';
import { statusLabel, statusPage, statusQuery } from '@/status/api';
import { fonts, space } from '@/theme/tokens';
import { useLayout } from '@/theme/use-layout';
import { usePalette } from '@/theme/use-palette';
import { formatUpdateDate, updatesQuery } from '@/updates/api';
import { useUnread } from '@/updates/seen';
import { UpdateRow } from '@/updates/update-row';
import { bytes, compact } from '@/usage/format';
import { MetricCard } from '@/usage/metric-card';
import type { OrganizationMetric } from '@/usage/organization';
import { organizationUsageQuery } from '@/usage/queries';
import { TrendCard } from '@/usage/trend-card';

/** Is anything wrong, how is usage going, and what's new: in that order. */
export default function Home() {
  const palette = usePalette();
  const layout = useLayout();
  const client = useQueryClient();
  const { organization, loaded, error: organizationError } = useOrganization();
  const organizationId = organization?.$id ?? null;

  const alerts = useQuery(alertsQuery(organizationId));
  const status = useQuery(statusQuery);
  const usage = useQuery(organizationUsageQuery(organizationId));
  const projects = useQuery(projectsQuery(organizationId));
  const updates = useQuery(updatesQuery);
  const { isUnread } = useUnread();

  const [refreshing, setRefreshing] = useState(false);
  async function refresh() {
    setRefreshing(true);
    await client.refetchQueries({ type: 'active' });
    setRefreshing(false);
  }

  const firing = (alerts.data ?? []).filter((alert) => alert.status === 'firing');
  const critical = firing.filter((alert) => alert.critical).length;
  const incident = status.data?.incidents.find((entry) => entry.active);

  const latest = updates.data?.[0];

  const names = new Map((projects.data ?? []).map((project) => [project.id, project]));
  const top = [...(usage.data?.projects ?? [])].sort((a, b) => b.bandwidth - a.bandwidth).slice(0, 3);

  const tile = { flexBasis: layout.wide ? '22%' : '45%' } as const;
  const card = (metric: OrganizationMetric) => (
    <MetricCard
      key={metric.id}
      label={metric.label}
      value={metric.unit === 'bytes' ? bytes(metric.total) : compact(metric.total)}
      values={metric.points.map((point) => point.value)}
      style={tile}
      sparkline={layout.wide ? 64 : undefined}
      onPress={() => router.push({ pathname: '/usage/[metric]', params: { metric: metric.id } })}
    />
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

      <View style={layout.wide ? styles.row : styles.stack}>
        <Card
          style={layout.wide && styles.side}
          label={
            firing.length === 0 ? 'All clear' : `${firing.length} firing${critical > 0 ? `, ${critical} critical` : ''}`
          }
          onPress={() => router.navigate('/alerts')}>
          <Label>Alerts</Label>
          <View style={styles.health}>
            <SymbolView
              name={
                firing.length === 0
                  ? { ios: 'checkmark.circle.fill', android: 'check_circle' }
                  : { ios: 'exclamationmark.triangle.fill', android: 'warning' }
              }
              size={24}
              tintColor={firing.length === 0 ? palette.foreground.success : palette.foreground.error}
            />
            <Text style={[styles.healthTitle, { color: palette.foreground.primary }]}>
              {alerts.data === undefined ? ' ' : firing.length === 0 ? 'All clear' : `${firing.length} firing`}
            </Text>
            {critical > 0 && (
              <Text style={[styles.healthDetail, { color: palette.foreground.secondary }]}>{critical} critical</Text>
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

      <View style={styles.block}>
        <Label inset>Usage this cycle</Label>
        <View style={styles.grid}>
          {usage.data === undefined && !usage.isError ? (
            <>
              <MetricCard label="Bandwidth" value=" " style={tile} />
              <MetricCard label="Executions" value=" " style={tile} />
            </>
          ) : (
            usage.data?.metrics.slice(0, 2).map(card)
          )}
          {usage.data !== undefined && (
            <>
              <MetricCard label="Storage" value={bytes(usage.data.storage)} style={tile} />
              {usage.data.metrics.slice(2).map(card)}
            </>
          )}
        </View>
        {usage.isError && usage.data === undefined && (
          <Text style={[styles.note, { color: palette.foreground.tertiary }]}>Couldn’t load usage. Pull to retry.</Text>
        )}
      </View>

      {layout.wide ? (
        <>
          <View style={styles.row}>
            <View style={styles.main}>
              {usage.data?.metrics[0] !== undefined && <TrendCard metric={usage.data.metrics[0]} height={360} />}
            </View>
            <View style={[styles.side, styles.stack]}>
              <Label inset>Firing now</Label>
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
            <View style={[styles.side, styles.stack]}>
              <Label inset>Top projects</Label>
              {top.map((share) => {
                const project = names.get(share.projectId);
                return project === undefined ? (
                  <Section key={share.projectId}>
                    <Row
                      title={share.projectId}
                      subtitle={`${bytes(share.bandwidth)} bandwidth`}
                      onPress={() => router.navigate({ pathname: '/projects/[id]', params: { id: share.projectId } })}
                    />
                  </Section>
                ) : (
                  <ProjectRow
                    key={project.id}
                    project={project}
                    firing={firing.filter((alert) => projectOf(alert) === project.id).length}
                  />
                );
              })}
            </View>
            <View style={[styles.side, styles.stack]}>
              <Label inset>Latest from Appwrite</Label>
              {(updates.data ?? []).slice(0, 2).map((update) => (
                <UpdateRow key={update.slug} update={update} unread={isUnread(update)} />
              ))}
            </View>
          </View>
        </>
      ) : (
        <>
          {top.length > 0 && (
            <Section title="Top projects">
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
          )}

          {latest !== undefined && (
            <View style={styles.block}>
              <Label inset>Latest from Appwrite</Label>
              <Card
                label={latest.title}
                onPress={() => router.navigate({ pathname: '/updates/[slug]', params: { slug: latest.slug } })}>
                <Text
                  style={[
                    styles.date,
                    { color: isUnread(latest) ? palette.foreground.accent : palette.foreground.tertiary },
                  ]}>
                  {isUnread(latest) ? 'New · ' : ''}
                  {formatUpdateDate(latest.date)}
                </Text>
                <Text style={[styles.updateTitle, { color: palette.foreground.primary }]} numberOfLines={2}>
                  {latest.title}
                </Text>
              </Card>
            </View>
          )}
        </>
      )}

      <Freshness at={usage.dataUpdatedAt} />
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
    letterSpacing: -0.4,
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
    gap: space.s,
    marginTop: space.s,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space.m,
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
    marginTop: space.l,
  },
  date: {
    fontFamily: fonts.mono,
    fontSize: 12,
  },
  updateTitle: {
    fontFamily: fonts.brand,
    fontWeight: '500',
    fontSize: 18,
  },
  note: {
    fontSize: 13,
    paddingHorizontal: space.l,
  },
});
