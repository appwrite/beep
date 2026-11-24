import { useQuery } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { useHeaderHeight } from 'expo-router/react-navigation';
import { useState } from 'react';
import { FlatList, Platform, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { isUnhandled, projectOf } from '@/alerts/model';
import { alertsQuery } from '@/alerts/queries';
import { Button } from '@/components/button';
import { Heading } from '@/components/label';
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
  const { organization, loaded, error: organizationError, reload } = useOrganization();
  const organizationId = organization?.$id ?? null;
  const projects = useQuery(projectsQuery(organizationId));
  const alerts = useQuery(alertsQuery(organizationId));
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  // Searching only helps once the list runs past the screen, and it stays once shown so filtering can't hide it.
  const [tall, setTall] = useState(false);
  const [height, setHeight] = useState(0);
  const [content, setContent] = useState(0);
  const [scoped, setScoped] = useState(organizationId);
  if (scoped !== organizationId) {
    setScoped(organizationId);
    setTall(false);
    setContent(0);
    setSearch('');
  }
  // iOS runs the list under the large title and the tab bar, so only the space between them is on screen.
  const header = useHeaderHeight();
  const insets = useSafeAreaInsets();
  const visible = Platform.OS === 'ios' ? height - header - insets.bottom : height;
  if (!tall && visible > 0 && content > visible) {
    setTall(true);
  }

  async function refresh() {
    setRefreshing(true);
    // Without an organization there are no projects to ask for, only the organizations that didn't load.
    await (organizationId === null ? reload() : projects.refetch());
    setRefreshing(false);
  }

  const firing = (id: string) =>
    (alerts.data ?? []).filter((alert) => isUnhandled(alert) && projectOf(alert) === id).length;

  const term = search.trim().toLowerCase();
  const shown = (projects.data ?? []).filter(
    (project) => term === '' || project.name.toLowerCase().includes(term) || project.id.toLowerCase().includes(term),
  );
  // Projects with something firing are pinned over the rest, which keep their most recently updated order.
  const pinned = shown.filter((project) => firing(project.id) > 0);
  const rest = shown.filter((project) => firing(project.id) === 0);
  const count = (total: number) => <Text style={{ color: palette.foreground.tertiary }}>{total}</Text>;

  // An organization list that failed leaves nothing to load projects for, so it's the reason rather than "Loading".
  const failure = projects.error ?? (organizationId === null ? organizationError : null);
  const message =
    failure?.message ??
    (term !== '' && projects.data !== undefined ? `No projects match “${search.trim()}”.` : null) ??
    (projects.data === undefined && (!loaded || organizationId !== null)
      ? 'Loading projects…'
      : 'No projects in this organization yet.');

  return (
    <>
      <ScreenToolbar />
      {tall && (
        <Stack.SearchBar
          // Below the title, as on iOS 26 the system would otherwise fold it in beside the settings button.
          placement="stacked"
          placeholder="Search projects"
          hideWhenScrolling={false}
          autoCapitalize="none"
          onChangeText={(event) => setSearch(event.nativeEvent.text)}
          onCancelButtonPress={() => setSearch('')}
        />
      )}
      <FlatList
        contentInsetAdjustmentBehavior="automatic"
        style={{ backgroundColor: palette.background.default }}
        contentContainerStyle={[styles.list, layout.dashboard]}
        // A list can't change its columns in place, so a new shape is a new list.
        key={layout.wide ? 'grid' : 'list'}
        numColumns={layout.wide ? 2 : 1}
        columnWrapperStyle={layout.wide ? styles.columns : undefined}
        data={rest}
        onLayout={(event) => setHeight(event.nativeEvent.layout.height)}
        onContentSizeChange={(_, size) => setContent(size)}
        keyExtractor={(project) => project.id}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}
        ListHeaderComponent={
          <View style={styles.header}>
            <OrganizationPicker />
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
