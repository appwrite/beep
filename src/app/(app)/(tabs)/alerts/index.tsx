import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Platform, RefreshControl, ScrollView, SectionList, StyleSheet, Text, View } from 'react-native';

import { AlertRow } from '@/alerts/alert-row';
import { BudgetRow } from '@/alerts/budget-row';
import { type Alert, isAcknowledged, isMonitor, isUnhandled, type Monitor } from '@/alerts/model';
import { MonitorRow } from '@/alerts/monitor-row';
import { alertsQuery, monitorsQuery } from '@/alerts/queries';
import { severities, severityLabels, severityOf } from '@/alerts/severity';
import {
  type Budget,
  everything,
  type Filter,
  isBudgetGroup,
  matches,
  projects,
  sections,
  watched,
} from '@/alerts/timeline';
import { useSession } from '@/auth/session';
import { Button } from '@/components/button';
import { Chip } from '@/components/chip';
import { Offline } from '@/components/offline';
import { useOrganization } from '@/organizations/context';
import { OrganizationPicker, ScreenToolbar } from '@/organizations/header';
import { projectsQuery } from '@/projects/api';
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
  const catalog = useQuery(projectsQuery(organizationId));
  const error = query.error?.message ?? null;

  // A filter belongs to one organization's alerts; switching organizations clears it.
  const [filtered, setFiltered] = useState(organizationId);
  if (filtered !== organizationId) {
    setFiltered(organizationId);
    setFilter(everything);
  }

  const session = useSession();
  // Saved alerts that couldn't be refreshed are as old as their last fetch.
  const offline = session.offline || (query.isError && query.data !== undefined);

  async function refresh() {
    setRefreshing(true);
    if (session.offline) {
      await session.refresh();
    }
    await (organizationId === null ? reload() : Promise.all([query.refetch(), monitors.refetch()]));
    setRefreshing(false);
  }

  // Alerts and monitors appear in the same pass, so the Watching section never pushes the history down.
  const ready = alerts !== null && !monitors.isLoading;
  const timeline = useMemo(
    () => (ready ? sections((alerts ?? []).filter((alert) => matches(alert, filter))) : []),
    [ready, alerts, filter],
  );
  const watching = useMemo(
    () => (ready ? (monitors.data ?? []).filter((monitor) => matches(monitor, filter)) : []),
    [ready, monitors.data, filter],
  );
  // Firing alerts come first, then acknowledged ones; what's watched sits between them and the history.
  // Its count is of monitors, though the budget ones share a card.
  const shown = useMemo((): { title: string; count: number; data: (Alert | Monitor | Budget)[] }[] => {
    const history = timeline.map((section) => ({ ...section, count: section.data.length }));
    if (watching.length === 0) {
      return history;
    }
    const at = timeline.filter((section) => section.title === 'Firing' || section.title === 'Acknowledged').length;
    return [
      ...history.slice(0, at),
      { title: 'Watching', count: watching.length, data: watched(watching) },
      ...history.slice(at),
    ];
  }, [timeline, watching]);
  const names = useMemo(
    () => new Map((catalog.data ?? []).map((project) => [project.id, project.name])),
    [catalog.data],
  );
  const scopes = useMemo(
    () => projects([...(alerts ?? []), ...(monitors.data ?? [])], names),
    [alerts, monitors.data, names],
  );
  const firing = (alerts ?? []).filter(isUnhandled).length;
  const acknowledged = (alerts ?? []).filter(isAcknowledged).length;
  const unset = monitors.data?.length === 0;
  const narrowed = filter.firing || filter.severity !== null || filter.scope !== 'all';
  // Only the levels in use get a chip, and the chosen one keeps its chip while the list it narrowed is empty.
  const levels = useMemo(() => {
    const used = new Set([...(alerts ?? []), ...(monitors.data ?? [])].map(severityOf));
    return severities.filter((level) => used.has(level) || level === filter.severity);
  }, [alerts, monitors.data, filter.severity]);

  // Without the monitors there's no telling "nothing set" from "nothing firing".
  const summary = !ready
    ? ' '
    : firing + acknowledged > 0
      ? [firing > 0 && `${firing} firing`, acknowledged > 0 && `${acknowledged} acknowledged`]
          .filter(Boolean)
          .join(' · ')
      : monitors.isError
        ? 'Couldn’t load monitors'
        : unset
          ? 'No monitors'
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
        keyExtractor={(item) => (isBudgetGroup(item) || isMonitor(item) ? `monitor-${item.$id}` : item.$id)}
        stickySectionHeadersEnabled={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}
        ListHeaderComponent={
          <View style={styles.header}>
            <OrganizationPicker summary={summary} />
            {Platform.OS !== 'android' && (
              <Text style={[styles.summary, { color: palette.foreground.secondary }]}>{summary}</Text>
            )}
            {offline && <Offline since={query.dataUpdatedAt} style={styles.offline} />}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
              <Chip
                label="Firing"
                selected={filter.firing}
                onPress={() => setFilter({ ...filter, firing: !filter.firing })}
              />
              {levels.map((level) => (
                <Chip
                  key={level}
                  label={severityLabels[level]}
                  selected={filter.severity === level}
                  onPress={() => setFilter({ ...filter, severity: filter.severity === level ? null : level })}
                />
              ))}
              <Chip label="Budget" selected={filter.scope === 'budget'} onPress={() => toggleScope('budget')} />
              {scopes.length > 0 && <View style={[styles.divider, { backgroundColor: palette.border.strong }]} />}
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
          <Text accessibilityRole="header" style={[styles.section, { color: palette.foreground.primary }]}>
            {section.title} <Text style={{ color: palette.foreground.tertiary }}>{section.count}</Text>
          </Text>
        )}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        renderItem={({ item }) => {
          const open = (id: string) =>
            router.push({ pathname: '/alerts/[id]', params: { id, organizationId: organization?.$id ?? '' } });
          // A firing monitor leads to the alert it's firing for; the rest to their own screen.
          const inspect = (monitor: Monitor) =>
            monitor.enabled && monitor.status === 'firing' && monitor.alertId !== ''
              ? open(monitor.alertId)
              : router.push({
                  pathname: '/alerts/monitors/[id]',
                  params: { id: monitor.$id, organizationId: organization?.$id ?? '' },
                });
          if (isBudgetGroup(item)) {
            return <BudgetRow budget={item} onOpen={inspect} />;
          }
          if (isMonitor(item)) {
            return (
              <MonitorRow
                monitor={item}
                project={names.get(item.projectId) ?? item.projectId}
                onPress={() => inspect(item)}
              />
            );
          }
          return <AlertRow alert={item} onPress={() => open(item.$id)} />;
        }}
        ListFooterComponent={
          monitors.isError && shown.length > 0 ? (
            <Text style={[styles.quiet, { color: palette.foreground.tertiary }]}>
              Couldn’t load monitors. Pull to retry.
            </Text>
          ) : watching.length > 0 && timeline.length === 0 ? (
            <Text style={[styles.quiet, { color: palette.foreground.tertiary }]}>
              {(alerts ?? []).length === 0 ? 'Nothing has fired yet.' : 'No alerts match.'}
            </Text>
          ) : undefined
        }
      />
      {shown.length === 0 && (
        <View pointerEvents="box-none" style={styles.emptyContainer}>
          <Text style={[styles.empty, { color: palette.foreground.tertiary }]}>
            {organizationError?.message ??
              error ??
              monitors.error?.message ??
              (loaded && organization === null
                ? 'This account has no organizations yet. Create one in the console, then pull to refresh.'
                : !ready
                  ? 'Loading alerts…'
                  : unset && (alerts ?? []).length === 0
                    ? 'No monitors yet. Monitors you set in the console show up here.'
                    : 'No alerts or monitors match.')}
          </Text>
          {ready && narrowed && (
            <Button title="Clear filters" variant="secondary" onPress={() => setFilter(everything)} />
          )}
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
  offline: {
    marginHorizontal: space.l,
  },
  chips: {
    alignItems: 'center',
    gap: space.s,
    paddingHorizontal: space.l,
  },
  divider: {
    width: StyleSheet.hairlineWidth,
    height: 20,
    marginHorizontal: space.xs,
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
  quiet: {
    fontSize: 15,
    paddingHorizontal: space.xl,
    paddingTop: space.xl,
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
