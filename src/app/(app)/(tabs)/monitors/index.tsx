import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Platform, RefreshControl, SectionList, StyleSheet, Text, View } from 'react-native';

import { BudgetRow } from '@/alerts/budget-row';
import { isBudget, isMonitor, type Monitor, projectOf } from '@/alerts/model';
import { MonitorRow } from '@/alerts/monitor-row';
import { monitorsQuery } from '@/alerts/queries';
import { severities, severityLabels, severityOf } from '@/alerts/severity';
import {
  type Budget,
  everything,
  type Filter,
  found,
  isBudgetGroup,
  kindLabels,
  kindOf,
  matches,
  projects,
  watched,
} from '@/alerts/timeline';
import { useSession } from '@/auth/session';
import { Button } from '@/components/button';
import { FilterBar } from '@/components/filter-bar';
import { activeFilters, type FilterGroup, FilterSheet } from '@/components/filter-sheet';
import { Offline } from '@/components/offline';
import { useOrganization } from '@/organizations/context';
import { OrganizationPicker, ScreenToolbar } from '@/organizations/header';
import { projectsQuery } from '@/projects/api';
import { fonts, space } from '@/theme/tokens';
import { useLayout } from '@/theme/use-layout';
import { usePalette } from '@/theme/use-palette';

/**
 * Every monitor the organization has set, active ones first, then paused ones. What fires is the Alerts tab's: here a
 * firing monitor stays among the active ones and opens its alert.
 */
export default function Monitors() {
  const palette = usePalette();
  const layout = useLayout();
  const { organization, error: organizationError, loaded, reload } = useOrganization();
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<Filter>(everything);
  const [search, setSearch] = useState('');
  const [filtering, setFiltering] = useState(false);

  const organizationId = organization?.$id ?? null;
  const query = useQuery(monitorsQuery(organizationId));
  const catalog = useQuery(projectsQuery(organizationId));
  const monitors = query.data ?? null;

  const [scoped, setScoped] = useState(organizationId);
  if (scoped !== organizationId) {
    setScoped(organizationId);
    setFilter(everything);
    setSearch('');
  }

  const session = useSession();
  const offline = session.offline || (query.isError && query.data !== undefined);

  async function refresh() {
    setRefreshing(true);
    if (session.offline) {
      await session.refresh();
    }
    await (organizationId === null ? reload() : query.refetch());
    setRefreshing(false);
  }

  const names = useMemo(
    () => new Map((catalog.data ?? []).map((project) => [project.id, project.name])),
    [catalog.data],
  );
  const nameOf = (monitor: Monitor) => names.get(projectOf(monitor)) ?? projectOf(monitor);
  const kept = (selection: Filter) =>
    (monitors ?? []).filter((monitor) => matches(monitor, selection) && found(monitor, search, nameOf(monitor)));
  const shownMonitors = kept(filter);
  // The budget card shows its paused thresholds itself, so budget monitors stay together while any is active.
  const budgeting = shownMonitors.some((monitor) => isBudget(monitor) && monitor.enabled);
  const running = (monitor: Monitor) => monitor.enabled || (budgeting && isBudget(monitor));
  const enabled = shownMonitors.filter(running);
  const paused = shownMonitors.filter((monitor) => !running(monitor));
  // Counts are of monitors, though the budget ones share a card.
  const shown = [
    { title: 'Active', count: enabled.length, data: watched(enabled) },
    { title: 'Paused', count: paused.length, data: watched(paused) },
  ].filter((section) => section.count > 0);

  const groups = useMemo((): FilterGroup<Filter>[] => {
    const all = monitors ?? [];
    const levels = new Set(all.map(severityOf));
    const kinds = new Set(all.map(kindOf));
    return [
      {
        key: 'state',
        title: 'Status',
        options: [
          { value: 'active', label: 'Active' },
          { value: 'paused', label: 'Paused' },
        ],
      },
      {
        key: 'severity',
        title: 'Severity',
        options: severities
          .filter((level) => levels.has(level))
          .map((level) => ({ value: level, label: severityLabels[level], color: palette.chart.severity[level] })),
      },
      {
        key: 'kind',
        title: 'Type',
        options: (['usage', 'budget', 'check'] as const)
          .filter((kind) => kinds.has(kind))
          .map((kind) => ({ value: kind, label: kindLabels[kind] })),
      },
      {
        key: 'project',
        title: 'Project',
        options: projects(all, names).map((project) => ({ value: project.id, label: project.name })),
      },
    ];
  }, [monitors, names, palette]);

  const total = monitors?.length ?? 0;
  const pausedCount = (monitors ?? []).filter((monitor) => !monitor.enabled).length;
  const summary =
    monitors === null
      ? ' '
      : [`${total} ${total === 1 ? 'monitor' : 'monitors'}`, pausedCount > 0 && `${pausedCount} paused`]
          .filter(Boolean)
          .join(' · ');
  const active = activeFilters(filter, everything);
  const narrowed = active > 0 || search.trim() !== '';

  // A firing monitor leads to the alert it's firing for; the rest to their own screen.
  const inspect = (monitor: Monitor) =>
    monitor.enabled && monitor.status === 'firing' && monitor.alertId !== ''
      ? router.push({ pathname: '/alerts/[id]', params: { id: monitor.alertId, organizationId: organizationId ?? '' } })
      : router.push({
          pathname: '/monitors/[id]',
          params: { id: monitor.$id, organizationId: organizationId ?? '', projectId: projectOf(monitor) },
        });

  const empty =
    organizationError?.message ??
    query.error?.message ??
    (loaded && organization === null
      ? 'This account has no organizations yet. Create one in the console, then pull to refresh.'
      : monitors === null
        ? 'Loading monitors…'
        : total === 0
          ? 'No monitors yet. Monitors you set in the console show up here.'
          : null);

  return (
    <>
      <ScreenToolbar />
      <SectionList
        contentInsetAdjustmentBehavior="automatic"
        keyboardDismissMode="on-drag"
        style={{ backgroundColor: palette.background.default }}
        contentContainerStyle={[styles.list, layout.reading]}
        sections={shown}
        keyExtractor={(item: Monitor | Budget) => `monitor-${isBudgetGroup(item) ? '' : item.projectId}-${item.$id}`}
        stickySectionHeadersEnabled={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}
        ListHeaderComponent={
          <View style={styles.header}>
            <OrganizationPicker summary={summary} />
            {Platform.OS !== 'android' && (
              <Text style={[styles.summary, { color: palette.foreground.secondary }]}>{summary}</Text>
            )}
            {offline && <Offline since={query.dataUpdatedAt} style={styles.offline} />}
            <FilterBar
              search={search}
              onSearch={setSearch}
              placeholder="Search monitors"
              active={active}
              onFilters={() => setFiltering(true)}
            />
          </View>
        }
        renderSectionHeader={({ section }) => (
          <Text accessibilityRole="header" style={[styles.section, { color: palette.foreground.primary }]}>
            {section.title} <Text style={{ color: palette.foreground.tertiary }}>{section.count}</Text>
          </Text>
        )}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        renderItem={({ item }) =>
          isBudgetGroup(item) ? (
            <BudgetRow budget={item} onOpen={inspect} />
          ) : isMonitor(item) ? (
            <MonitorRow monitor={item} project={nameOf(item)} onPress={() => inspect(item)} />
          ) : null
        }
        ListEmptyComponent={
          empty !== null ? (
            <Text style={[styles.empty, { color: palette.foreground.tertiary }]}>{empty}</Text>
          ) : narrowed ? (
            <View style={styles.cleared}>
              <Text style={[styles.empty, { color: palette.foreground.tertiary }]}>No monitors match.</Text>
              <Button
                title="Clear filters"
                variant="secondary"
                onPress={() => {
                  setFilter(everything);
                  setSearch('');
                }}
              />
            </View>
          ) : undefined
        }
      />
      <FilterSheet
        visible={filtering}
        groups={groups}
        value={filter}
        initial={everything}
        count={(selection) => kept(selection).length}
        noun="monitor"
        onApply={setFilter}
        onClose={() => setFiltering(false)}
      />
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
  offline: {
    marginHorizontal: space.l,
  },
  section: {
    fontFamily: fonts.brand,
    fontWeight: '500',
    fontSize: 20,
    letterSpacing: -0.2,
    paddingHorizontal: space.l,
    paddingTop: space.xl,
    paddingBottom: space.m,
  },
  separator: {
    height: space.m,
  },
  cleared: {
    alignItems: 'center',
    gap: space.m,
  },
  empty: {
    textAlign: 'center',
    fontSize: 15,
    padding: space.xxl,
  },
});
