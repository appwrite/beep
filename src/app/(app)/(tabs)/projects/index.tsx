import { useQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';

import { isUnhandled, projectOf } from '@/alerts/model';
import { alertsQuery } from '@/alerts/queries';
import { Button } from '@/components/button';
import { FilterBar } from '@/components/filter-bar';
import { activeFilters, type FilterGroup, FilterSheet } from '@/components/filter-sheet';
import { Heading } from '@/components/label';
import { useOrganization } from '@/organizations/context';
import { OrganizationPicker, ScreenToolbar } from '@/organizations/header';
import { projectsQuery } from '@/projects/api';
import { allProjects, filterProjects, type ProjectFilter, regions, sortLabels } from '@/projects/filter';
import { ProjectRow } from '@/projects/project-row';
import { space } from '@/theme/tokens';
import { useLayout } from '@/theme/use-layout';
import { usePalette } from '@/theme/use-palette';

export default function Projects() {
  const palette = usePalette();
  const layout = useLayout();
  const { organization, loaded, error: organizationError, reload } = useOrganization();
  const organizationId = organization?.$id ?? null;
  const projects = useQuery(projectsQuery(organizationId));
  const alerts = useQuery(alertsQuery(organizationId));
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<ProjectFilter>(allProjects);
  const [filtering, setFiltering] = useState(false);
  const [scoped, setScoped] = useState(organizationId);
  if (scoped !== organizationId) {
    setScoped(organizationId);
    setSearch('');
    setFilter(allProjects);
  }

  async function refresh() {
    setRefreshing(true);
    // Without an organization there are no projects to ask for, only the organizations that didn't load.
    await (organizationId === null ? reload() : projects.refetch());
    setRefreshing(false);
  }

  const firing = (id: string) =>
    (alerts.data ?? []).filter((alert) => isUnhandled(alert) && projectOf(alert) === id).length;

  // Firing projects are pinned above the rest, so the list waits for the alerts that say which ones they are rather
  // than drawing and then reshuffling under a Firing group that turns up on top of it.
  const settled = alerts.data !== undefined || alerts.isError;
  const listed = settled ? (projects.data ?? []) : [];
  const kept = (selection: ProjectFilter) => filterProjects(listed, selection, search, firing);
  const shown = kept(filter);
  const active = activeFilters(filter, allProjects);
  const groups = useMemo(
    (): FilterGroup<ProjectFilter>[] => [
      {
        key: 'status',
        title: 'Status',
        options: [
          { value: 'firing', label: 'Firing' },
          { value: 'healthy', label: 'Healthy' },
        ],
      },
      { key: 'region', title: 'Region', options: regions(projects.data ?? []) },
      {
        key: 'sort',
        title: 'Sort by',
        single: true,
        options: (['recent', 'name'] as const).map((sort) => ({ value: sort, label: sortLabels[sort] })),
      },
    ],
    [projects.data],
  );
  // Projects with something firing are pinned over the rest, which keep their most recently updated order.
  const pinned = shown.filter((project) => firing(project.id) > 0);
  const rest = shown.filter((project) => firing(project.id) === 0);
  const count = (total: number) => <Text style={{ color: palette.foreground.tertiary }}>{total}</Text>;

  // An organization list that failed leaves nothing to load projects for, so it's the reason rather than "Loading".
  const failure = projects.error ?? (organizationId === null ? organizationError : null);
  const message =
    failure?.message ??
    ((search.trim() !== '' || active > 0) && projects.data !== undefined ? 'No projects match.' : null) ??
    ((projects.data === undefined || !settled) && (!loaded || organizationId !== null)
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
        data={rest}
        keyboardDismissMode="on-drag"
        keyExtractor={(project) => project.id}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}
        ListHeaderComponent={
          <View style={styles.header}>
            <OrganizationPicker />
            <FilterBar
              search={search}
              onSearch={setSearch}
              placeholder="Search projects"
              active={active}
              onFilters={() => setFiltering(true)}
              style={styles.filters}
            />
            {pinned.length > 0 && (
              <>
                <Heading>Firing {count(pinned.length)}</Heading>
                <View style={[styles.pinned, layout.wide && styles.grid]}>
                  {pinned.map((project) => (
                    <View key={project.id} style={layout.wide && styles.half}>
                      <ProjectRow project={project} firing={firing(project.id)} />
                    </View>
                  ))}
                </View>
              </>
            )}
            {rest.length > 0 && (
              <Heading>
                {pinned.length > 0 ? 'All projects' : 'Projects'} {count(rest.length)}
              </Heading>
            )}
          </View>
        }
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        ListEmptyComponent={
          // In a fragment, as the list reports any other empty component's layout as its own, and the loading
          // message's would then stand in for the list's height so the search never showed.
          shown.length === 0 ? (
            <>
              <Text style={[styles.empty, { color: palette.foreground.tertiary }]}>{message}</Text>
              {failure !== null && (
                <Button title="Try again" variant="secondary" loading={refreshing} onPress={refresh} />
              )}
            </>
          ) : undefined
        }
        renderItem={({ item }) => (
          <View style={[styles.cell, layout.wide && styles.half]}>
            <ProjectRow project={item} firing={firing(item.id)} />
          </View>
        )}
      />
      <FilterSheet
        visible={filtering}
        groups={groups}
        value={filter}
        initial={allProjects}
        count={(selection) => kept(selection).length}
        noun="project"
        onApply={setFilter}
        onClose={() => setFiltering(false)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  list: {
    padding: space.l,
    gap: space.s,
  },
  header: {
    gap: space.s,
    paddingBottom: space.xs,
  },
  filters: {
    paddingHorizontal: 0,
    marginBottom: space.xs,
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
  pinned: {
    gap: space.s,
    marginBottom: space.s,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: space.m,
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
