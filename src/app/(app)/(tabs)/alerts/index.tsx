import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Platform, RefreshControl, SectionList, StyleSheet, Text, View } from 'react-native';

import { AlertRow } from '@/alerts/alert-row';
import { AllClear } from '@/alerts/all-clear';
import { type Alert, isAcknowledged, isUnhandled, projectOf } from '@/alerts/model';
import { alertsQuery, historyQuery, monitorsQuery } from '@/alerts/queries';
import { ResolvedRow } from '@/alerts/resolved-row';
import { severities, severityLabels, severityOf } from '@/alerts/severity';
import {
  everything,
  type Filter,
  found,
  kindLabels,
  kindOf,
  matches,
  projects,
  type Range,
  ranges,
  sections,
} from '@/alerts/timeline';
import { useSession } from '@/auth/session';
import { Button } from '@/components/button';
import { FilterBar } from '@/components/filter-bar';
import { activeFilters, type FilterGroup, FilterSheet } from '@/components/filter-sheet';
import { Offline } from '@/components/offline';
import { Segments } from '@/components/segments';
import { Toggle } from '@/components/toggle';
import { useOrganization } from '@/organizations/context';
import { OrganizationPicker, ScreenToolbar } from '@/organizations/header';
import { projectsQuery } from '@/projects/api';
import { fonts, space } from '@/theme/tokens';
import { useLayout } from '@/theme/use-layout';
import { usePalette } from '@/theme/use-palette';

/** Firing and acknowledged alerts, the History heading, then resolved alerts by day. */
type Shown = { key: string; title: string; kind: 'active' | 'history' | 'day'; data: Alert[] };

/**
 * What fires now, and nothing else unless asked: monitors have their own tab, and resolved alerts appear only with
 * History on, under their own heading, as compact rows that never read like a live alert.
 */
export default function Alerts() {
  const palette = usePalette();
  const layout = useLayout();
  const { organization, error: organizationError, loaded, reload } = useOrganization();
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<Filter>(everything);
  const [search, setSearch] = useState('');
  const [filtering, setFiltering] = useState(false);
  const [history, setHistory] = useState(false);
  const [range, setRange] = useState<Range>('7d');

  const organizationId = organization?.$id ?? null;
  const query = useQuery(alertsQuery(organizationId));
  const alerts = query.data ?? null;
  const monitors = useQuery(monitorsQuery(organizationId));
  const resolved = useQuery(historyQuery(organizationId, range, history));
  const catalog = useQuery(projectsQuery(organizationId));
  const error = query.error?.message ?? null;

  // Filters and search belong to one organization's alerts; switching organizations clears them.
  const [scoped, setScoped] = useState(organizationId);
  if (scoped !== organizationId) {
    setScoped(organizationId);
    setFilter(everything);
    setSearch('');
  }

  const session = useSession();
  // Saved alerts that couldn't be refreshed are as old as their last fetch.
  const offline = session.offline || (query.isError && query.data !== undefined);

  async function refresh() {
    setRefreshing(true);
    if (session.offline) {
      await session.refresh();
    }
    await (organizationId === null
      ? reload()
      : Promise.all([query.refetch(), monitors.refetch(), ...(history ? [resolved.refetch()] : [])]));
    setRefreshing(false);
  }

  const names = useMemo(
    () => new Map((catalog.data ?? []).map((project) => [project.id, project.name])),
    [catalog.data],
  );
  const nameOf = (alert: Alert) => alert.projectName || names.get(projectOf(alert)) || projectOf(alert);
  // What a filter would keep, before it's applied too, so the sheet can say how many it shows.
  // The latest alerts hold every one still firing; the history comes in full from its own query.
  const candidates = useMemo(
    () => [...(alerts ?? []).filter((alert) => alert.status === 'firing'), ...(history ? (resolved.data ?? []) : [])],
    [alerts, history, resolved.data],
  );
  const kept = (selection: Filter) =>
    candidates.filter((alert) => matches(alert, selection) && found(alert, search, nameOf(alert)));
  const shownAlerts = kept(filter);

  const shown = ((): Shown[] => {
    const active = sections(shownAlerts.filter((alert) => alert.status === 'firing')).map((section): Shown => ({
      key: section.title,
      ...section,
      kind: 'active',
    }));
    if (!history) {
      return active;
    }
    const days = sections(shownAlerts.filter((alert) => alert.status === 'resolved')).map((section): Shown => ({
      key: `day-${section.title}`,
      ...section,
      kind: 'day',
    }));
    return [...active, { key: 'history', title: 'History', kind: 'history', data: [] }, ...days];
  })();

  // The sheet offers what the list can show: firing alerts, and the history range while it shows.
  const scopes = useMemo(() => projects(candidates, names), [candidates, names]);
  const groups = useMemo((): FilterGroup<Filter>[] => {
    const levels = new Set(candidates.map(severityOf));
    const kinds = new Set(candidates.map(kindOf));
    return [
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
        options: scopes.map((project) => ({ value: project.id, label: project.name })),
      },
    ];
  }, [candidates, scopes, palette]);

  const ready = alerts !== null;
  const firing = (alerts ?? []).filter(isUnhandled).length;
  const acknowledged = (alerts ?? []).filter(isAcknowledged).length;
  const active = activeFilters(filter, everything);
  const narrowed = active > 0 || search.trim() !== '';
  const summary = !ready
    ? ' '
    : firing + acknowledged > 0
      ? [firing > 0 && `${firing} firing`, acknowledged > 0 && `${acknowledged} acknowledged`]
          .filter(Boolean)
          .join(' · ')
      : 'Nothing firing';

  const open = (id: string) =>
    router.push({ pathname: '/alerts/[id]', params: { id, organizationId: organization?.$id ?? '' } });
  const clear = () => {
    setFilter(everything);
    setSearch('');
  };

  const empty =
    organizationError?.message ??
    error ??
    (loaded && organization === null
      ? 'This account has no organizations yet. Create one in the console, then pull to refresh.'
      : !ready
        ? 'Loading alerts…'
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
        keyExtractor={(item) => item.$id}
        stickySectionHeadersEnabled={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}
        ListHeaderComponent={
          <View style={styles.header}>
            <OrganizationPicker summary={summary} />
            <View style={styles.row}>
              <Text style={[styles.summary, { color: palette.foreground.secondary }]}>
                {Platform.OS === 'android' ? '' : summary}
              </Text>
              <View style={styles.toggle}>
                <Text style={[styles.toggleLabel, { color: palette.foreground.primary }]}>History</Text>
                <Toggle accessibilityLabel="Show history" value={history} onValueChange={setHistory} />
              </View>
            </View>
            {offline && <Offline since={query.dataUpdatedAt} style={styles.offline} />}
            <FilterBar
              search={search}
              onSearch={setSearch}
              placeholder="Search alerts"
              active={active}
              onFilters={() => setFiltering(true)}
            />
          </View>
        }
        renderSectionHeader={({ section }) =>
          section.kind === 'history' ? (
            <View style={styles.history}>
              <View style={styles.divider}>
                <Text accessibilityRole="header" style={[styles.heading, { color: palette.foreground.secondary }]}>
                  History
                </Text>
                <View style={[styles.rule, { backgroundColor: palette.border.strong }]} />
              </View>
              <Segments options={ranges} value={range} onChange={setRange} />
              {shown.every((entry) => entry.kind !== 'day') && (
                <Text style={[styles.quiet, { color: palette.foreground.tertiary }]}>
                  {resolved.isPending
                    ? 'Loading history…'
                    : resolved.isError
                      ? 'Couldn’t load the history. Pull to retry.'
                      : narrowed
                        ? 'No resolved alerts match.'
                        : 'Nothing resolved in this range.'}
                </Text>
              )}
            </View>
          ) : section.kind === 'day' ? (
            <Text accessibilityRole="header" style={[styles.day, { color: palette.foreground.tertiary }]}>
              {section.title.toUpperCase()} <Text>{section.data.length}</Text>
            </Text>
          ) : (
            <Text accessibilityRole="header" style={[styles.section, { color: palette.foreground.primary }]}>
              {section.title} <Text style={{ color: palette.foreground.tertiary }}>{section.data.length}</Text>
            </Text>
          )
        }
        ItemSeparatorComponent={({ section }: { section: Shown }) =>
          section.kind === 'day' ? null : <View style={styles.separator} />
        }
        renderItem={({ item, index, section }) =>
          section.kind === 'day' ? (
            <ResolvedRow
              alert={item}
              project={nameOf(item)}
              first={index === 0}
              last={index === section.data.length - 1}
              onPress={() => open(item.$id)}
            />
          ) : (
            <AlertRow alert={item} status={false} onPress={() => open(item.$id)} />
          )
        }
        ListEmptyComponent={
          empty !== null ? (
            <Text style={[styles.empty, { color: palette.foreground.tertiary }]}>{empty}</Text>
          ) : narrowed ? (
            <View style={styles.cleared}>
              <Text style={[styles.empty, { color: palette.foreground.tertiary }]}>No alerts match.</Text>
              <Button title="Clear filters" variant="secondary" onPress={clear} />
            </View>
          ) : (
            <AllClear monitors={monitors.data?.length ?? null} onHistory={() => setHistory(true)} />
          )
        }
      />
      <FilterSheet
        visible={filtering}
        groups={groups}
        value={filter}
        initial={everything}
        count={(selection) => kept(selection).length}
        noun="alert"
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
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.m,
    paddingHorizontal: space.l,
  },
  summary: {
    flexShrink: 1,
    fontSize: 15,
  },
  toggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.s,
  },
  toggleLabel: {
    fontSize: 15,
    fontWeight: '500',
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
  history: {
    gap: space.m,
    paddingHorizontal: space.l,
    paddingTop: space.xxl,
  },
  divider: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.m,
  },
  heading: {
    fontFamily: fonts.brand,
    fontWeight: '500',
    fontSize: 20,
    letterSpacing: -0.2,
  },
  rule: {
    flex: 1,
    height: StyleSheet.hairlineWidth,
  },
  day: {
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: 0.5,
    paddingHorizontal: space.l,
    paddingTop: space.xl,
    paddingBottom: space.s,
  },
  separator: {
    height: space.m,
  },
  quiet: {
    fontSize: 15,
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
