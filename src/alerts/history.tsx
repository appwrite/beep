import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { formatValue } from '@/alerts/format';
import type { Alert } from '@/alerts/model';
import { formatPointTime, UsageChart } from '@/charts/usage-chart';
import { Label } from '@/components/label';
import { projectsQuery } from '@/projects/api';
import { fonts, space } from '@/theme/tokens';
import { usePalette } from '@/theme/use-palette';
import { loadAlertHistory } from '@/usage/project';
import type { Point } from '@/usage/series';

/**
 * Hourly readings around the alert, to see what led up to it. A monitor may sum over a longer window than an
 * hour, so these are not on the threshold's scale and the chart doesn't draw the threshold.
 */
export function AlertHistory({
  alert,
  project: projectId,
  organizationId,
}: {
  alert: Alert;
  project: string;
  organizationId: string;
}) {
  const palette = usePalette();
  const projects = useQuery(projectsQuery(organizationId));
  const project = projects.data?.find((entry) => entry.id === projectId);
  const [selected, setSelected] = useState<Point | null>(null);

  const history = useQuery({
    queryKey: ['alertHistory', alert.$id, alert.resolvedAt],
    queryFn: () => loadAlertHistory(project!, alert.metric, alert.$createdAt, alert.resolvedAt),
    enabled: project !== undefined,
    staleTime: 5 * 60_000,
  });

  const points = history.data;
  if (points === undefined || points.length < 2) {
    return null;
  }

  return (
    <View style={styles.block}>
      <Label inset>{selected === null ? 'Around this alert, per hour' : formatPointTime(points, selected.time)}</Label>
      {selected !== null && (
        <Text style={[styles.value, { color: palette.foreground.primary }]}>{formatValue(alert, selected.value)}</Text>
      )}
      <UsageChart points={points} format={(value) => formatValue(alert, value)} onSelect={setSelected} />
    </View>
  );
}

const styles = StyleSheet.create({
  block: {
    gap: space.s,
  },
  value: {
    fontFamily: fonts.brand,
    fontWeight: '500',
    fontSize: 24,
    paddingHorizontal: space.l,
  },
});
