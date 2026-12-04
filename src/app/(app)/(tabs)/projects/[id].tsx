import { useQuery } from '@tanstack/react-query';
import { router, Stack, useLocalSearchParams, useNavigation } from 'expo-router';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { useEffect, useRef, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, type ScrollViewInstance, StyleSheet, Text, View } from 'react-native';

import { AlertRow } from '@/alerts/alert-row';
import { projectOf } from '@/alerts/model';
import { alertsQuery } from '@/alerts/queries';
import { openConsole } from '@/appwrite/client';
import { consoleUrl } from '@/appwrite/urls';
import { formatPointTime, UsageChart } from '@/charts/usage-chart';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Heading, Label } from '@/components/label';
import { Segments } from '@/components/segments';
import { useOrganization } from '@/organizations/context';
import { projectsQuery, regionName } from '@/projects/api';
import { fonts, radius, space } from '@/theme/tokens';
import { useLayout } from '@/theme/use-layout';
import { usePalette } from '@/theme/use-palette';
import { compact, describeChange, formatChange, formatUnit } from '@/usage/format';
import { type MetricId, projectMetrics, resourceLabels } from '@/usage/project';
import { projectUsageQuery, resourcesQuery } from '@/usage/queries';
import { type Point, type RangeId, rangeIds, ranges } from '@/usage/series';

/** What each count in the project is, at a glance. */
const resourceIcons: Record<string, SymbolViewProps['name']> = {
  Databases: { ios: 'cylinder.split.1x2', android: 'database' },
  Functions: { ios: 'bolt', android: 'bolt' },
  Sites: { ios: 'globe', android: 'language' },
  Buckets: { ios: 'folder', android: 'folder' },
  Users: { ios: 'person.2', android: 'group' },
  Topics: { ios: 'megaphone', android: 'campaign' },
};

export default function ProjectDetail() {
  const palette = usePalette();
  const layout = useLayout();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { organization, error: organizationError, reload } = useOrganization();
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
  // Where the chart's card starts, as the table reports its place inside the card.
  const chart = useRef(0);

  const usage = useQuery(projectUsageQuery(project, range));
  const resources = useQuery(resourcesQuery(project));
  const alerts = useQuery(alertsQuery(organizationId));

  const [refreshing, setRefreshing] = useState(false);
  async function refresh() {
    setRefreshing(true);
    await Promise.all([usage.refetch(), resources.refetch(), alerts.refetch()]);
    setRefreshing(false);
  }

  // Without the project there's no usage to ask for, so trying again goes back to whichever list didn't load.
  const [retrying, setRetrying] = useState(false);
  async function retry() {
    setRetrying(true);
    await (project !== null ? usage.refetch() : organization === null ? reload() : projects.refetch());
    setRetrying(false);
  }

  const metric = projectMetrics.find((entry) => entry.id === metricId) ?? projectMetrics[0];
  const current = usage.data?.[metric.id];
  const projectAlerts = (alerts.data ?? []).filter((alert) => projectOf(alert) === id).slice(0, 5);
  const format = (value: number) => formatUnit(metric.unit, value);
  // Up reads as growth, as on a revenue chart; a change that rounds to nothing takes neither colour.
  const tone = (change: number) =>
    Math.round(change * 100) === 0
      ? palette.foreground.secondary
      : change > 0
        ? palette.foreground.success
        : palette.foreground.error;
  const earlier =
    selected === null ? undefined : current?.previous?.points.find((point) => point.time === selected.time);
  const lost = project === null ? (projects.error ?? (organization === null ? organizationError : null)) : null;
  const problem =
    usage.error?.message ??
    lost?.message ??
    (project === null && projects.data !== undefined ? 'Project not found in this organization.' : null);

  return (
    <ScrollView
      ref={scroll}
      contentInsetAdjustmentBehavior="automatic"
      style={{ backgroundColor: palette.background.default }}
      contentContainerStyle={[styles.content, layout.dashboard]}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}>
      <Stack.Title>{project?.name ?? 'Project'}</Stack.Title>

      <Segments
        options={rangeIds.map((entry) => ({ value: entry, label: ranges[entry].label }))}
        value={range}
        onChange={setRange}
      />

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={[styles.metrics, layout.wide && styles.metricsWide]}
        style={styles.rail}>
        {projectMetrics.map((entry) => {
          const reading = usage.data?.[entry.id];
          const active = entry.id === metric.id;
          const figure = reading === undefined ? '' : `: ${formatUnit(entry.unit, reading.value)}`;
          const trend = reading?.change == null ? '' : `, ${describeChange(reading.change)}`;
          return (
            <Pressable
              key={entry.id}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              accessibilityLabel={`${entry.label}${figure}${trend}`}
              onPress={() => setMetricId(entry.id)}
              style={({ pressed }) => [
                styles.metric,
                layout.wide && styles.metricWide,
                {
                  backgroundColor: pressed ? palette.surface.raised : palette.surface.card,
                  borderColor: active ? palette.chart.line : palette.surface.edge,
                },
              ]}>
              <Label>{entry.label}</Label>
              <View style={styles.metricFigure}>
                {/* A tile keeps its width as its figure loads, shrinking a long one to fit, so the tiles after it
                    don't slide along the rail on opening or on each change of range. */}
                <Text
                  style={[styles.metricValue, { color: palette.foreground.primary }]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.6}>
                  {reading !== undefined ? formatUnit(entry.unit, reading.value) : usage.isError ? '—' : ' '}
                </Text>
                {reading?.change != null && (
                  <Text style={[styles.metricChange, { color: tone(reading.change) }]}>
                    {formatChange(reading.change)}
                  </Text>
                )}
              </View>
            </Pressable>
          );
        })}
      </ScrollView>

      <Card style={styles.chart} onLayout={(event) => (chart.current = event.nativeEvent.layout.y)}>
        <View style={styles.hero}>
          <Label>
            {selected === null
              ? `${metric.label} · ${metric.gauge ? 'now' : ranges[range].label}`
              : formatPointTime(current?.points ?? [], selected.time)}
          </Label>
          <View style={styles.figure}>
            <Text style={[styles.value, { color: palette.foreground.primary }]} numberOfLines={1}>
              {current === undefined ? ' ' : format(selected?.value ?? current.value)}
            </Text>
            {selected === null && current?.change != null && (
              <Text
                accessibilityLabel={`${describeChange(current.change)} from the previous ${ranges[range].label}`}
                style={[styles.delta, { color: tone(current.change) }]}>
                {formatChange(current.change)}
              </Text>
            )}
          </View>
          {/* The line stays while scrubbing, so the chart doesn't move under the finger. */}
          <Text
            // Android keeps an old label when the prop goes away, so the blank line is a new element.
            key={current?.previous == null ? 'blank' : 'previous'}
            style={[styles.change, { color: palette.foreground.secondary }]}>
            {current?.previous == null
              ? ' '
              : selected === null
                ? `${format(current.previous.value)} previous ${ranges[range].label}`
                : earlier === undefined
                  ? ' '
                  : `${format(earlier.value)} ${ranges[range].label} earlier`}
          </Text>
        </View>

        {problem !== null && current === undefined ? (
          <View style={styles.problem}>
            <Text style={[styles.note, { color: palette.foreground.tertiary }]}>{problem}</Text>
            {(usage.isError || lost !== null) && (
              <Button title="Try again" variant="secondary" loading={retrying} onPress={retry} />
            )}
          </View>
        ) : (
          <UsageChart
            points={current?.points ?? []}
            comparison={current?.previous?.points}
            format={format}
            onSelect={setSelected}
            loading={current === undefined}
            onTable={(offset) => scroll.current?.scrollTo({ y: chart.current + offset - space.l, animated: true })}
          />
        )}
      </Card>

      {!resources.isError && (
        <View style={styles.block}>
          <Heading>In this project</Heading>
          {/* Tiles on one card rather than cards of their own, as the counts don't lead anywhere. */}
          <Card style={styles.resources}>
            {(resources.data ?? resourceLabels.map((label) => ({ label, count: null }))).map((entry) => (
              <View
                key={entry.label}
                accessible
                accessibilityLabel={entry.count === null ? entry.label : `${compact(entry.count)} ${entry.label}`}
                style={[
                  styles.resource,
                  layout.wide && styles.resourceWide,
                  { backgroundColor: palette.surface.nested },
                ]}>
                {resourceIcons[entry.label] !== undefined && (
                  <SymbolView name={resourceIcons[entry.label]} size={18} tintColor={palette.foreground.tertiary} />
                )}
                <Text style={[styles.count, { color: palette.foreground.primary }]}>
                  {entry.count === null ? ' ' : compact(entry.count)}
                </Text>
                <Text style={[styles.resourceLabel, { color: palette.foreground.secondary }]}>{entry.label}</Text>
              </View>
            ))}
          </Card>
        </View>
      )}

      {/* Under the alerts, which turn up on their own, so what follows waits for them rather than being pushed. */}
      {alerts.data === undefined && alerts.fetchStatus !== 'idle' ? null : (
        <>
          {projectAlerts.length > 0 && (
            <View style={styles.block}>
              <Heading>Alerts</Heading>
              <View style={styles.alerts}>
                {projectAlerts.map((alert) => (
                  <AlertRow
                    key={alert.$id}
                    alert={alert}
                    inset={false}
                    onPress={() =>
                      // With the anchor, the Alerts tab keeps its list under the alert: Back and the tab lead to it.
                      router.navigate(
                        { pathname: '/alerts/[id]', params: { id: alert.$id, organizationId: organizationId ?? '' } },
                        { withAnchor: true },
                      )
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
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: space.l,
    gap: space.l,
    paddingBottom: space.xxl,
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
    width: 'auto',
  },
  metric: {
    paddingHorizontal: space.l,
    paddingVertical: space.m,
    gap: 2,
    width: 168,
    borderRadius: radius.l,
    borderCurve: 'continuous',
    borderWidth: 1.5,
  },
  metricFigure: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: space.xs,
    marginTop: space.xxs,
  },
  metricValue: {
    flexShrink: 1,
    fontFamily: fonts.brand,
    fontWeight: '500',
    fontSize: 22,
    letterSpacing: -0.3,
    fontVariant: ['tabular-nums'],
  },
  metricChange: {
    flexShrink: 0,
    fontSize: 14,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
  },
  chart: {
    padding: space.xl,
    gap: space.l,
  },
  hero: {
    gap: space.xxs,
  },
  figure: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: space.s,
  },
  value: {
    flexShrink: 1,
    fontFamily: fonts.brand,
    fontWeight: '500',
    fontSize: 36,
    letterSpacing: -0.8,
  },
  delta: {
    fontFamily: fonts.brand,
    fontSize: 20,
    letterSpacing: -0.3,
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
    gap: space.s,
    padding: space.s,
  },
  // Inset by the card's padding, so its corners follow the card's.
  resource: {
    flexGrow: 1,
    flexBasis: '30%',
    gap: 2,
    padding: space.m,
    borderRadius: radius.l - space.s,
    borderCurve: 'continuous',
  },
  resourceWide: {
    flexBasis: '15%',
  },
  count: {
    fontFamily: fonts.brand,
    fontWeight: '500',
    fontSize: 22,
    letterSpacing: -0.3,
    marginTop: space.xs,
  },
  resourceLabel: {
    fontSize: 13,
  },
  alerts: {
    gap: space.s,
  },
});
