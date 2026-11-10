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

type CardProps = {
  name: string;
  detail: string;
  /** The figure the sparkline draws, as each line is scaled to its own peak. */
  value?: string;
  values?: number[];
  firing?: number;
  label?: string;
  id?: string;
  loading?: boolean;
};

/** The same shape loading as loaded, so a row doesn't move anything when its data arrives. */
export function ProjectCard({ name, detail, value, values = [], firing = 0, label, id, loading }: CardProps) {
  const palette = usePalette();
  return (
    <Card
      label={label}
      onPress={id === undefined ? undefined : () => router.push({ pathname: '/projects/[id]', params: { id } })}>
      <View style={styles.top}>
        <Text style={[styles.name, { color: palette.foreground.primary }]} numberOfLines={1}>
          {name}
        </Text>
        <View style={styles.side}>
          {firing > 0 && <StatusPill status="firing" />}
          {value !== undefined && <Text style={[styles.value, { color: palette.foreground.primary }]}>{value}</Text>}
        </View>
      </View>
      <Text style={[styles.detail, { color: palette.foreground.secondary }]} numberOfLines={1}>
        {detail}
      </Text>
      <Sparkline values={values} height={36} loading={loading} />
    </Card>
  );
}

/** A row loads its own requests when it scrolls into view, as the API has no per-organization equivalent. */
export function ProjectRow({ project, firing }: { project: Project; firing: number }) {
  const requests = useQuery(requestsQuery(project));
  const total = requests.data === undefined ? null : sum(requests.data);
  return (
    <ProjectCard
      id={project.id}
      name={project.name}
      detail={`${regionName(project.region)} · requests in 24h`}
      value={total === null ? undefined : compact(total)}
      values={requests.data?.map((point) => point.value)}
      loading={requests.data === undefined && !requests.isError}
      firing={firing}
      label={`${project.name}, ${regionName(project.region)}${total === null ? '' : `, ${compact(total)} requests in 24 hours`}`}
    />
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
    letterSpacing: -0.2,
  },
  side: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.s,
  },
  value: {
    fontFamily: fonts.brand,
    fontWeight: '500',
    fontSize: 20,
    letterSpacing: -0.3,
    fontVariant: ['tabular-nums'],
  },
  detail: {
    fontSize: 14,
    marginBottom: space.s,
  },
});
