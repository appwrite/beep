import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { Sparkline } from '@/charts/sparkline';
import { Card } from '@/components/card';
import { StatusPill } from '@/components/status-pill';
import { type Project, regionName } from '@/projects/api';
import { fonts, space } from '@/theme/tokens';
import { usePalette } from '@/theme/use-palette';
import { compact } from '@/usage/format';
import { requestsQuery } from '@/usage/queries';
import { sum } from '@/usage/series';

/** A row loads its own requests when it scrolls into view, as the API has no per-organization equivalent. */
export function ProjectRow({ project, firing }: { project: Project; firing: number }) {
  const palette = usePalette();
  const requests = useQuery(requestsQuery(project));
  const total = requests.data === undefined ? null : sum(requests.data);
  return (
    <Card
      label={`${project.name}, ${regionName(project.region)}${total === null ? '' : `, ${compact(total)} requests in 24 hours`}`}
      onPress={() => router.push({ pathname: '/projects/[id]', params: { id: project.id } })}>
      <View style={styles.top}>
        <Text style={[styles.name, { color: palette.foreground.primary }]} numberOfLines={1}>
          {project.name}
        </Text>
        {firing > 0 && <StatusPill status="firing" />}
      </View>
      <Text style={[styles.detail, { color: palette.foreground.secondary }]}>
        {regionName(project.region)}
        {total === null ? '' : ` · ${compact(total)} requests in 24h`}
      </Text>
      {requests.data !== undefined && <Sparkline values={requests.data.map((point) => point.value)} height={32} />}
    </Card>
  );
}

const styles = StyleSheet.create({
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.s,
  },
  name: {
    flexShrink: 1,
    fontFamily: fonts.brand,
    fontWeight: '500',
    fontSize: 18,
  },
  detail: {
    fontSize: 14,
    marginBottom: space.xs,
  },
});
