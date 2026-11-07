import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Platform, RefreshControl, ScrollView, SectionList, StyleSheet, Text, View } from 'react-native';

import { AlertRow } from '@/alerts/alert-row';
import { alertsQuery, monitorsQuery } from '@/alerts/queries';
import { everything, type Filter, matches, projects, sections } from '@/alerts/timeline';
import { Chip } from '@/components/chip';
import { useOrganization } from '@/organizations/context';
import { OrganizationPicker, ScreenToolbar } from '@/organizations/header';
import { fonts, space } from '@/theme/tokens';
import { useLayout } from '@/theme/use-layout';
import { usePalette } from '@/theme/use-palette';

export default function Alerts() {
  const palette = usePalette();
  const layout = useLayout();
  const { organization, error: organizationError, loaded, reload } = useOrganization();
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<Filter>(everything);

  const organizationId = organization?.$id ?? null;
  const query = useQuery(alertsQuery(organizationId));
  const alerts = query.data ?? null;
  const monitors = useQuery(monitorsQuery(organizationId));
  const error = query.error?.message ?? null;

  // A filter belongs to one organization's alerts; switching organizations clears it.
  const [filtered, setFiltered] = useState(organizationId);
  if (filtered !== organizationId) {
    setFiltered(organizationId);
    setFilter(everything);
  }

  async function refresh() {
    setRefreshing(true);
    await (organizationId === null ? reload() : query.refetch());
    setRefreshing(false);
  }

  const shown = useMemo(() => sections((alerts ?? []).filter((alert) => matches(alert, filter))), [alerts, filter]);
  const scopes = useMemo(() => projects(alerts ?? []), [alerts]);
  const firing = (alerts ?? []).filter((alert) => alert.status === 'firing').length;

  const summary =
    alerts === null || (firing === 0 && monitors.isLoading)
      ? ' '
      : firing > 0
        ? `${firing} firing`
        : monitors.data === 0
          ? 'No alerts set yet'
          : 'All clear';

  const toggleScope = (scope: string) => setFilter({ ...filter, scope: filter.scope === scope ? 'all' : scope });

  return (
    <>
      <ScreenToolbar />
      <SectionList
        contentInsetAdjustmentBehavior="automatic"
        style={{ backgroundColor: palette.background.default }}
        contentContainerStyle={[styles.list, layout.reading]}
        sections={shown}
        keyExtractor={(alert) => alert.$id}
        stickySectionHeadersEnabled={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}
        ListHeaderComponent={
          <View style={styles.header}>
            <OrganizationPicker summary={summary} />
            {Platform.OS !== 'android' && (
              <Text style={[styles.summary, { color: palette.foreground.secondary }]}>{summary}</Text>
            )}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
              <Chip
                label="Firing"
                selected={filter.firing}
                onPress={() => setFilter({ ...filter, firing: !filter.firing })}
              />
              <Chip
                label="Critical"
                selected={filter.critical}
                onPress={() => setFilter({ ...filter, critical: !filter.critical })}
              />
              <Chip label="Budget" selected={filter.scope === 'budget'} onPress={() => toggleScope('budget')} />
              {scopes.map((project) => (
                <Chip
                  key={project.id}
                  label={project.name}
                  selected={filter.scope === project.id}
                  onPress={() => toggleScope(project.id)}
                />
              ))}
            </ScrollView>
          </View>
        }
        renderSectionHeader={({ section }) => (
          <Text style={[styles.section, { color: palette.foreground.tertiary }]}>
            {section.title} · {section.data.length}
          </Text>
        )}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        renderItem={({ item }) => (
          <AlertRow
            alert={item}
            onPress={() =>
              router.push({
                pathname: '/alerts/[id]',
                params: { id: item.$id, organizationId: organization?.$id ?? '' },
              })
            }
          />
        )}
      />
      {shown.length === 0 && (
        <View pointerEvents="none" style={styles.emptyContainer}>
          <Text style={[styles.empty, { color: palette.foreground.tertiary }]}>
            {organizationError?.message ??
              error ??
              (loaded && organization === null
                ? 'This account has no organizations yet. Create one in the console, then pull to refresh.'
                : alerts === null
                  ? 'Loading alerts…'
                  : 'No alerts match. Monitors you’re notified on show up here.')}
          </Text>
        </View>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  list: {
    paddingBottom: space.xxl,
  },
  header: {
    gap: space.m,
    paddingBottom: space.s,
  },
  summary: {
    fontSize: 15,
    paddingHorizontal: space.l,
  },
  chips: {
    gap: space.s,
    paddingHorizontal: space.l,
  },
  section: {
    fontFamily: fonts.mono,
    fontSize: 12,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    paddingHorizontal: space.xl,
    paddingTop: space.xl,
    paddingBottom: space.s,
  },
  separator: {
    height: space.m,
  },
  emptyContainer: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  empty: {
    textAlign: 'center',
    fontSize: 15,
    padding: space.xxl,
  },
});
