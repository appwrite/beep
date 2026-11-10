import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { RefreshControl, ScrollView, type ScrollViewInstance, StyleSheet, Text, View } from 'react-native';

import { AlertRow } from '@/alerts/alert-row';
import { projectOf } from '@/alerts/model';
import { alertsQuery } from '@/alerts/queries';
import { PropertyList } from '@/analytics/property-list';
import { refreshAnalytics } from '@/analytics/queries';
import { consoleUrl, openConsole } from '@/appwrite/client';
import { Hero } from '@/charts/hero';
import { MetricRail } from '@/charts/metric-rail';
import { formatPointTime, UsageChart } from '@/charts/usage-chart';
import { Button } from '@/components/button';
import { Chip } from '@/components/chip';
import { Figures } from '@/components/figures';
import { Label } from '@/components/label';
import { useOrganization } from '@/organizations/context';
import { useLeaveOnSwitch } from '@/organizations/use-leave-on-switch';
import { projectsQuery, regionName } from '@/projects/api';
import { space } from '@/theme/tokens';
import { useLayout } from '@/theme/use-layout';
import { usePalette } from '@/theme/use-palette';
import { compact, formatUnit } from '@/usage/format';
import { type MetricId, projectMetrics, resourceLabels } from '@/usage/project';
import { projectUsageQuery, resourcesQuery } from '@/usage/queries';
import { type Point, type RangeId, rangeIds, ranges } from '@/usage/series';

export default function ProjectDetail() {
  const palette = usePalette();
  const layout = useLayout();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { organization } = useOrganization();
  const organizationId = organization?.$id ?? null;
  const projects = useQuery(projectsQuery(organizationId));
  const project = projects.data?.find((entry) => entry.id === id) ?? null;

  useLeaveOnSwitch(organizationId);

  const [range, setRange] = useState<RangeId>('24h');
  const [metricId, setMetricId] = useState<MetricId>('requests');
  const [selected, setSelected] = useState<Point | null>(null);
  const scroll = useRef<ScrollViewInstance>(null);

  const usage = useQuery(projectUsageQuery(project, range));
  const resources = useQuery(resourcesQuery(project));
  const alerts = useQuery(alertsQuery(organizationId));
  const client = useQueryClient();

  const [refreshing, setRefreshing] = useState(false);
  async function refresh() {
    setRefreshing(true);
    await Promise.all([usage.refetch(), resources.refetch(), alerts.refetch(), refreshAnalytics(client, id)]);
    setRefreshing(false);
  }

  const metric = projectMetrics.find((entry) => entry.id === metricId) ?? projectMetrics[0];
  const current = usage.data?.[metric.id];
  const projectAlerts = (alerts.data ?? []).filter((alert) => projectOf(alert) === id).slice(0, 5);
  const format = (value: number) => formatUnit(metric.unit, value);
  const problem =
    usage.error?.message ??
    (project === null && projects.data !== undefined ? 'Project not found in this organization.' : null);

  return (
    <ScrollView
      ref={scroll}
      contentInsetAdjustmentBehavior="automatic"
      style={{ backgroundColor: palette.background.default }}
      contentContainerStyle={[styles.content, layout.dashboard]}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}>
      <Stack.Title>{project?.name ?? 'Project'}</Stack.Title>

      <View style={styles.chips}>
        {rangeIds.map((entry) => (
          <Chip key={entry} label={ranges[entry].label} selected={range === entry} onPress={() => setRange(entry)} />
        ))}
      </View>

      <MetricRail
        metrics={projectMetrics.map((entry) => {
          const reading = usage.data?.[entry.id];
          return {
            id: entry.id,
            label: entry.label,
            value: reading === undefined ? undefined : formatUnit(entry.unit, reading.value),
          };
        })}
        selected={metric.id}
        onSelect={setMetricId}
        failed={usage.isError}
      />

      <Hero
        label={
          selected === null
            ? `${metric.label} · ${metric.gauge ? 'now' : ranges[range].label}`
            : formatPointTime(current?.points ?? [], selected.time)
        }
        value={current === undefined ? ' ' : format(selected?.value ?? current.value)}
        change={current?.change}
        range={range}
        scrubbing={selected !== null}
      />

      {problem !== null && current === undefined ? (
        <View style={styles.problem}>
          <Text style={[styles.note, { color: palette.foreground.tertiary }]}>{problem}</Text>
          {usage.isError && (
            <Button title="Try again" variant="secondary" loading={usage.isFetching} onPress={() => usage.refetch()} />
          )}
        </View>
      ) : (
        <UsageChart
          points={current?.points ?? []}
          format={format}
          onSelect={setSelected}
          loading={current === undefined}
          onTable={(offset) => scroll.current?.scrollTo({ y: offset - space.l, animated: true })}
        />
      )}

      {!resources.isError && (
        <View style={styles.block}>
          <Label inset>In this project</Label>
          <Figures
            figures={(resources.data ?? resourceLabels.map((label) => ({ label, count: null }))).map((entry) => ({
              label: entry.label,
              value: entry.count === null ? null : compact(entry.count),
              spoken: entry.count === null ? entry.label : `${compact(entry.count)} ${entry.label}`,
            }))}
          />
        </View>
      )}

      <PropertyList project={project} />

      {projectAlerts.length > 0 && (
        <View style={styles.block}>
          <Label inset>Alerts</Label>
          <View style={styles.alerts}>
            {projectAlerts.map((alert) => (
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
            ))}
          </View>
        </View>
      )}

      <Text style={[styles.note, { color: palette.foreground.tertiary }]}>
        {project === null ? ' ' : `${regionName(project.region)} · ${project.id}`}
      </Text>
      <Button
        title="Open in console"
        icon={{ ios: 'safari', android: 'open_in_new' }}
        onPress={() => openConsole(`${consoleUrl}/project-${project?.region ?? ''}-${id}`)}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: space.l,
    gap: space.l,
    paddingBottom: space.xxl,
  },
  chips: {
    flexDirection: 'row',
    gap: space.s,
  },
  note: {
    fontSize: 13,
    textAlign: 'center',
  },
  problem: {
    gap: space.m,
  },
  block: {
    gap: space.s,
  },
  alerts: {
    gap: space.s,
  },
});
