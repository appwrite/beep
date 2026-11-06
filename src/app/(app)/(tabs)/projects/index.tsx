import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';

import { projectOf } from '@/alerts/model';
import { alertsQuery } from '@/alerts/queries';
import { useOrganization } from '@/organizations/context';
import { OrganizationPicker, ScreenToolbar } from '@/organizations/header';
import { projectsQuery } from '@/projects/api';
import { ProjectRow } from '@/projects/project-row';
import { space } from '@/theme/tokens';
import { useLayout } from '@/theme/use-layout';
import { usePalette } from '@/theme/use-palette';

export default function Projects() {
  const palette = usePalette();
  const layout = useLayout();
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
    (projects.data === undefined && (!loaded || organizationId !== null)
      ? 'Loading projects…'
      : 'No projects in this organization yet.');

  return (
    <>
      <ScreenToolbar />
      <FlatList
        contentInsetAdjustmentBehavior="automatic"
        style={{ backgroundColor: palette.background.default }}
        contentContainerStyle={[styles.list, layout.dashboard]}
        // A list can't change its columns in place, so a new shape is a new list.
        key={layout.wide ? 'grid' : 'list'}
        numColumns={layout.wide ? 2 : 1}
        columnWrapperStyle={layout.wide ? styles.columns : undefined}
        data={projects.data ?? []}
        keyExtractor={(project) => project.id}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}
        ListHeaderComponent={<OrganizationPicker />}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        ListEmptyComponent={<Text style={[styles.empty, { color: palette.foreground.tertiary }]}>{message}</Text>}
        renderItem={({ item }) => (
          <View style={[styles.cell, layout.wide && styles.half]}>
            <ProjectRow project={item} firing={firing(item.id)} />
          </View>
        )}
      />
    </>
  );
}

const styles = StyleSheet.create({
  list: {
    padding: space.l,
    gap: space.s,
  },
  columns: {
    gap: space.m,
  },
  cell: {
    flex: 1,
    flexBasis: 0,
  },
  // Half the row, so an odd last project doesn't stretch across both columns.
  half: {
    maxWidth: '49.4%',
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
