import { useQuery } from '@tanstack/react-query';
import { router, Stack, useLocalSearchParams, useNavigation } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useRef, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, type ScrollViewInstance, StyleSheet, Text, View } from 'react-native';

import { AlertRow } from '@/alerts/alert-row';
import { projectOf } from '@/alerts/model';
import { alertsQuery } from '@/alerts/queries';
import { consoleUrl } from '@/appwrite/client';
import { formatPointTime, UsageChart } from '@/charts/usage-chart';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Chip } from '@/components/chip';
import { Label } from '@/components/label';
import { useOrganization } from '@/organizations/context';
import { projectsQuery, regionName } from '@/projects/api';
import { fonts, radius, space } from '@/theme/tokens';
import { useLayout } from '@/theme/use-layout';
import { usePalette } from '@/theme/use-palette';
import { compact, describeChange, formatChange, formatUnit } from '@/usage/format';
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

  // A project belongs to one organization, so switching to another goes back to that one's list.
  const navigation = useNavigation();
  const opened = useRef(organizationId);
  useEffect(() => {
    if (opened.current === null) {
      opened.current = organizationId;
    } else if (organizationId !== opened.current) {
      navigation.dispatch({ type: 'POP_TO_TOP' });
    }
  }, [organizationId, navigation]);

  const [range, setRange] = useState<RangeId>('24h');
  const [metricId, setMetricId] = useState<MetricId>('requests');
  const [selected, setSelected] = useState<Point | null>(null);
  const scroll = useRef<ScrollViewInstance>(null);

  const usage = useQuery(projectUsageQuery(project, range));
  const resources = useQuery(resourcesQuery(project));
  const alerts = useQuery(alertsQuery(organizationId));

  const [refreshing, setRefreshing] = useState(false);
  async function refresh() {
    setRefreshing(true);
    await Promise.all([usage.refetch(), resources.refetch(), alerts.refetch()]);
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

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={[styles.metrics, layout.wide && styles.metricsWide]}
        style={styles.rail}>
        {projectMetrics.map((entry) => {
          const reading = usage.data?.[entry.id];
          const active = entry.id === metric.id;
          return (
            <Pressable
              key={entry.id}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              accessibilityLabel={`${entry.label}${reading === undefined ? '' : `: ${formatUnit(entry.unit, reading.value)}`}`}
              onPress={() => setMetricId(entry.id)}
              style={[
                styles.metric,
                layout.wide && styles.metricWide,
                {
                  backgroundColor: palette.background.primary,
                  borderColor: active ? palette.chart.line : palette.border.neutral,
                },
              ]}>
              <Label>{entry.label}</Label>
              <Text style={[styles.metricValue, { color: palette.foreground.primary }]}>
                {reading !== undefined ? formatUnit(entry.unit, reading.value) : usage.isError ? '—' : ' '}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <View style={styles.hero}>
        <Label>
          {selected === null
            ? `${metric.label} · ${metric.gauge ? 'now' : ranges[range].label}`
            : formatPointTime(current?.points ?? [], selected.time)}
        </Label>
        <Text style={[styles.value, { color: palette.foreground.primary }]}>
          {current === undefined ? ' ' : format(selected?.value ?? current.value)}
        </Text>
        {/* The line stays while scrubbing, so the chart doesn't move under the finger. */}
        <Text
          // Android keeps an old label when the prop goes away, so the blank line is a new element.
          key={current?.change == null ? 'blank' : 'change'}
          accessibilityLabel={
            current?.change == null
              ? undefined
              : `${describeChange(current.change)} from the previous ${ranges[range].label}`
          }
          style={[styles.change, { color: palette.foreground.secondary }]}>
          {selected === null && current?.change != null
            ? `${formatChange(current.change)} vs previous ${ranges[range].label}`
            : ' '}
        </Text>
      </View>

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
          {/* One panel of figures rather than a card each, as the counts don't lead anywhere. */}
          <Card style={styles.resources}>
            {(resources.data ?? resourceLabels.map((label) => ({ label, count: null }))).map((entry) => (
              <View
                key={entry.label}
                accessible
                accessibilityLabel={entry.count === null ? entry.label : `${compact(entry.count)} ${entry.label}`}
                style={[styles.resource, layout.wide && styles.resourceWide]}>
                <Text style={[styles.count, { color: palette.foreground.primary }]}>
                  {entry.count === null ? ' ' : compact(entry.count)}
                </Text>
                <Text style={[styles.resourceLabel, { color: palette.foreground.secondary }]}>{entry.label}</Text>
              </View>
            ))}
          </Card>
        </View>
      )}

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
        onPress={() => WebBrowser.openBrowserAsync(`${consoleUrl}/project-${project?.region ?? ''}-${id}`)}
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
  rail: {
    marginHorizontal: -space.l,
    flexGrow: 0,
  },
  metrics: {
    gap: space.s,
    paddingHorizontal: space.l,
  },
  metricsWide: {
    flexGrow: 1,
  },
  metricWide: {
    flex: 1,
  },
  metric: {
    padding: space.m,
    gap: space.xxs,
    minWidth: 120,
    borderRadius: radius.m,
    borderCurve: 'continuous',
    borderWidth: 1,
  },
  metricValue: {
    fontFamily: fonts.brand,
    fontWeight: '500',
    fontSize: 18,
  },
  hero: {
    gap: space.xs,
  },
  value: {
    fontFamily: fonts.brand,
    fontWeight: '500',
    fontSize: 44,
    letterSpacing: -1,
  },
  change: {
    fontSize: 15,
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
  resources: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: space.l,
  },
  resource: {
    flexGrow: 1,
    flexBasis: '30%',
    gap: 2,
  },
  resourceWide: {
    flexBasis: '15%',
  },
  count: {
    fontFamily: fonts.brand,
    fontWeight: '500',
    fontSize: 20,
  },
  resourceLabel: {
    fontSize: 13,
  },
  alerts: {
    gap: space.s,
  },
});
