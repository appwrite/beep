import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { RefreshControl, ScrollView, type ScrollViewInstance, StyleSheet, Text, View } from 'react-native';

import { Breakdown } from '@/analytics/breakdown';
import { describeProperty, formatFigure } from '@/analytics/format';
import { Live } from '@/analytics/live';
import {
  breakdownPanels,
  engagementMetric,
  metricLabel,
  propertyMetrics,
  propertyState,
  type SeriesMetricId,
  seriesMetric,
} from '@/analytics/model';
import { overviewQuery, refreshAnalytics } from '@/analytics/queries';
import { useProperty } from '@/analytics/use-property';
import { consoleUrl, openConsole } from '@/appwrite/client';
import { Hero } from '@/charts/hero';
import { MetricRail } from '@/charts/metric-rail';
import { formatPointTime, UsageChart } from '@/charts/usage-chart';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Chip } from '@/components/chip';
import { Figures } from '@/components/figures';
import { Label } from '@/components/label';
import { useLeaveOnSwitch } from '@/organizations/use-leave-on-switch';
import { fonts, space } from '@/theme/tokens';
import { useLayout } from '@/theme/use-layout';
import { usePalette } from '@/theme/use-palette';
import { compact } from '@/usage/format';
import { type Point, type RangeId, rangeIds, ranges } from '@/usage/series';

/** One analytics property over a range, laid out like its project: totals, a chart, then where visitors came from. */
export default function PropertyDetail() {
  const palette = usePalette();
  const layout = useLayout();
  const client = useQueryClient();
  const { id, propertyId } = useLocalSearchParams<{ id: string; propertyId: string }>();
  const { organizationId, project, property, missing } = useProperty(id, propertyId);

  useLeaveOnSwitch(organizationId);

  const [range, setRange] = useState<RangeId>('24h');
  const [metricId, setMetricId] = useState<SeriesMetricId | null>(null);
  const [selected, setSelected] = useState<Point | null>(null);
  const scroll = useRef<ScrollViewInstance>(null);

  const overview = useQuery(overviewQuery(project, propertyId, range));

  const [refreshing, setRefreshing] = useState(false);
  async function refresh() {
    setRefreshing(true);
    await refreshAnalytics(client, id, propertyId);
    setRefreshing(false);
  }

  // Until the property loads, a site's metrics hold the space, as most properties are sites.
  const type = property?.type ?? 'web';
  const state = property === null ? null : propertyState(property);
  const charted = propertyMetrics[type].series;
  const metric = seriesMetric(metricId !== null && charted.includes(metricId) ? metricId : charted[0]);
  const totals = overview.data?.totals;
  const points = overview.data?.series[metric.id] ?? [];
  const problem = missing ?? (totals === undefined ? (overview.error?.message ?? null) : null);

  return (
    <ScrollView
      ref={scroll}
      contentInsetAdjustmentBehavior="automatic"
      style={{ backgroundColor: palette.background.default }}
      contentContainerStyle={[styles.content, layout.dashboard]}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}>
      <Stack.Title>{property?.name ?? 'Analytics'}</Stack.Title>

      {state === 'waiting' ? (
        <Card>
          <Text style={[styles.title, { color: palette.foreground.primary }]}>Waiting for the first visitor</Text>
          <Text style={[styles.body, { color: palette.foreground.secondary }]}>
            Events show up here a few seconds after the property’s tracking code goes live.
          </Text>
        </Card>
      ) : (
        <>
          <View style={styles.bar}>
            <View style={styles.chips}>
              {rangeIds.map((entry) => (
                <Chip
                  key={entry}
                  label={ranges[entry].label}
                  selected={range === entry}
                  onPress={() => setRange(entry)}
                />
              ))}
            </View>
            <Live project={project} property={property} />
          </View>

          <MetricRail
            metrics={charted.map((entry) => ({
              id: entry,
              label: metricLabel(seriesMetric(entry), type),
              value: totals === undefined ? undefined : compact(totals[entry].value),
            }))}
            selected={metric.id}
            onSelect={setMetricId}
            failed={overview.isError}
          />

          <Hero
            label={
              selected === null
                ? `${metricLabel(metric, type)} · ${ranges[range].label}`
                : formatPointTime(points, selected.time)
            }
            // Unique visitors don't add up across buckets, so the headline is the range's own total.
            value={totals === undefined ? ' ' : compact(selected?.value ?? totals[metric.id].value)}
            change={totals?.[metric.id].change}
            range={range}
            scrubbing={selected !== null}
          />

          {state === 'disabled' && (
            <Text style={[styles.note, { color: palette.foreground.tertiary }]}>
              Tracking is off, so new events are dropped.
            </Text>
          )}

          {problem !== null ? (
            <View style={styles.problem}>
              <Text style={[styles.note, { color: palette.foreground.tertiary }]}>{problem}</Text>
              {missing === null && overview.isError && (
                <Button
                  title="Try again"
                  variant="secondary"
                  loading={overview.isFetching}
                  onPress={() => overview.refetch()}
                />
              )}
            </View>
          ) : (
            <UsageChart
              points={points}
              format={compact}
              onSelect={setSelected}
              loading={totals === undefined}
              onTable={(offset) => scroll.current?.scrollTo({ y: offset - space.l, animated: true })}
            />
          )}

          {missing === null && !overview.isError && (
            <View style={styles.block}>
              <Label inset>Engagement</Label>
              <Figures
                figures={propertyMetrics[type].engagement.map((entry) => {
                  const figure = engagementMetric(entry);
                  const label = metricLabel(figure, type);
                  const value = totals === undefined ? null : formatFigure(figure.unit, totals[entry].value);
                  return { label, value, spoken: `${label}: ${value}` };
                })}
              />
            </View>
          )}

          {project !== null && property !== null && (
            <View style={[styles.panels, layout.wide && styles.grid]}>
              {breakdownPanels[property.type].map((panel) => (
                <View key={panel.id} style={layout.wide && styles.half}>
                  <Breakdown project={project} property={property} panel={panel} range={range} />
                </View>
              ))}
            </View>
          )}
        </>
      )}

      <Text style={[styles.note, { color: palette.foreground.tertiary }]}>
        {property === null ? ' ' : describeProperty(property)}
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
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.s,
  },
  chips: {
    flexDirection: 'row',
    gap: space.s,
  },
  title: {
    fontFamily: fonts.brand,
    fontWeight: '500',
    fontSize: 18,
  },
  body: {
    fontSize: 15,
    lineHeight: 21,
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
  panels: {
    gap: space.l,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: space.l,
  },
  // Half the row less the gap, so an odd last panel doesn't stretch across both columns.
  half: {
    flexBasis: '48%',
    flexGrow: 1,
    maxWidth: '49.4%',
  },
});
