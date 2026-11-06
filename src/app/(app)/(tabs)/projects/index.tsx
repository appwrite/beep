import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';

import { projectOf } from '@/alerts/model';
import { alertsQuery } from '@/alerts/queries';
import { Sparkline } from '@/charts/sparkline';
import { Card } from '@/components/card';
import { StatusPill } from '@/components/status-pill';
import { useOrganization } from '@/organizations/context';
import { OrganizationPicker, ScreenToolbar } from '@/organizations/header';
import { type Project, projectsQuery, regionName } from '@/projects/api';
import { fonts, space } from '@/theme/tokens';
import { usePalette } from '@/theme/use-palette';
import { compact } from '@/usage/format';
import { requestsQuery } from '@/usage/queries';
import { sum } from '@/usage/series';

/** A row loads its own requests when it scrolls into view, as the API has no per-organization equivalent. */
function ProjectRow({ project, firing }: { project: Project; firing: number }) {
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

export default function Projects() {
  const palette = usePalette();
  const { organization, loaded } = useOrganization();
  const organizationId = organization?.$id ?? null;
  const projects = useQuery(projectsQuery(organizationId));
  const alerts = useQuery(alertsQuery(organizationId));
  const [refreshing, setRefreshing] = useState(false);

  async function refresh() {
    setRefreshing(true);
    await projects.refetch();
    setRefreshing(false);
  }

  const firing = (id: string) =>
    (alerts.data ?? []).filter((alert) => alert.status === 'firing' && projectOf(alert) === id).length;

  const message =
    projects.error?.message ??
    (projects.data === undefined && !loaded ? 'Loading projects…' : 'No projects in this organization yet.');

  return (
    <>
      <ScreenToolbar />
      <FlatList
        contentInsetAdjustmentBehavior="automatic"
        style={{ backgroundColor: palette.background.default }}
        contentContainerStyle={styles.list}
        data={projects.data ?? []}
        keyExtractor={(project) => project.id}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}
        ListHeaderComponent={<OrganizationPicker />}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        ListEmptyComponent={<Text style={[styles.empty, { color: palette.foreground.tertiary }]}>{message}</Text>}
        renderItem={({ item }) => <ProjectRow project={item} firing={firing(item.id)} />}
      />
    </>
  );
}

const styles = StyleSheet.create({
  list: {
    padding: space.l,
    gap: space.s,
  },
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
  separator: {
    height: space.xxs,
  },
  empty: {
    textAlign: 'center',
    fontSize: 15,
    padding: space.xxl,
  },
});
