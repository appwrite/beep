import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { formatValue } from '@/alerts/format';
import type { Alert } from '@/alerts/model';
import { formatPointTime, UsageChart } from '@/charts/usage-chart';
import { Card } from '@/components/card';
import { Label } from '@/components/label';
import { projectsQuery } from '@/projects/api';
import { space } from '@/theme/tokens';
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
  const projects = useQuery(projectsQuery(organizationId));
  const project = projects.data?.find((entry) => entry.id === projectId);
  const [selected, setSelected] = useState<Point | null>(null);

  const history = useQuery({
    queryKey: ['alertHistory', alert.$id, alert.resolvedAt],
    queryFn: () => loadAlertHistory(project!, alert.metric!, alert.$createdAt, alert.resolvedAt ?? null),
    // A probe's alert reads no usage metric, so it has no history to show.
    enabled: project !== undefined && !!alert.metric,
    staleTime: 5 * 60_000,
  });

  if (!alert.metric) {
    return null;
  }
  // The card stays, at the chart's height, when the readings can't load: it said it was loading them, and taking it
  // away would pull everything under it up.
  const failed = history.isError || projects.isError || (projects.data !== undefined && project === undefined);
  const points = failed ? [] : (history.data ?? []);

  return (
    <Card style={styles.card}>
      {/* The reading shares the label's line, so the chart doesn't move under the finger. */}
      <Label>
        {selected === null
          ? 'Around this alert, per hour'
          : `${formatPointTime(points, selected.time)} · ${formatValue(alert, selected.value)}`}
      </Label>
      <UsageChart
        points={points}
        format={(value) => formatValue(alert, value)}
        onSelect={setSelected}
        loading={!failed && history.data === undefined}
        empty={failed ? 'Couldn’t load the readings around this alert.' : undefined}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: space.xl,
    gap: space.l,
  },
});
