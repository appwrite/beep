import { router, Stack } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { RefreshControl, ScrollView, SectionList, StyleSheet, Text, View } from 'react-native';

import { listAlerts } from '@/alerts/api';
import { AlertRow } from '@/alerts/alert-row';
import type { Alert } from '@/alerts/model';
import { useOrganization } from '@/alerts/organization';
import { everything, type Filter, matches, projects, sections } from '@/alerts/timeline';
import { Chip } from '@/components/chip';
import { fonts, space } from '@/theme/tokens';
import { usePalette } from '@/theme/use-palette';

export default function Alerts() {
  const palette = usePalette();
  const { organizations, organization, select, error: organizationError } = useOrganization();
  const [alerts, setAlerts] = useState<Alert[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<Filter>(everything);

  const organizationId = organization?.$id ?? null;

  const load = useCallback(
    (id: string) =>
      listAlerts(id).then(
        (list) => {
          setAlerts(list);
          setError(null);
        },
        (caught: unknown) => setError(caught instanceof Error ? caught.message : String(caught)),
      ),
    [],
  );

  useEffect(() => {
    if (organizationId !== null) {
      load(organizationId);
    }
  }, [organizationId, load]);

  async function refresh() {
    if (organizationId === null) {
      return;
    }
    setRefreshing(true);
    await load(organizationId);
    setRefreshing(false);
  }

  const shown = useMemo(() => sections((alerts ?? []).filter((alert) => matches(alert, filter))), [alerts, filter]);
  const scopes = useMemo(() => projects(alerts ?? []), [alerts]);
  const firing = (alerts ?? []).filter((alert) => alert.status === 'firing').length;

  const toggleScope = (scope: string) => setFilter({ ...filter, scope: filter.scope === scope ? 'all' : scope });

  return (
    <>
      <Stack.Toolbar placement="left">
        <Stack.Toolbar.Menu icon="building.2" title={organization?.name ?? 'Organization'}>
          {organizations.map((entry) => (
            <Stack.Toolbar.MenuAction
              key={entry.$id}
              isOn={entry.$id === organization?.$id}
              onPress={() => {
                select(entry.$id);
                setFilter(everything);
              }}>
              {entry.name}
            </Stack.Toolbar.MenuAction>
          ))}
        </Stack.Toolbar.Menu>
      </Stack.Toolbar>
      <Stack.Toolbar placement="right">
        <Stack.Toolbar.Button icon="gearshape" accessibilityLabel="Settings" onPress={() => router.push('/settings')} />
      </Stack.Toolbar>
      <SectionList
        contentInsetAdjustmentBehavior="automatic"
        style={{ backgroundColor: palette.background.default }}
        contentContainerStyle={styles.list}
        sections={shown}
        keyExtractor={(alert) => alert.$id}
        stickySectionHeadersEnabled={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}
        ListHeaderComponent={
          <View style={styles.header}>
            <Text style={[styles.summary, { color: palette.foreground.secondary }]}>
              {organization?.name ?? ' '}
              {alerts !== null && (firing === 0 ? ' · all clear' : ` · ${firing} firing`)}
            </Text>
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
        ListEmptyComponent={
          <Text style={[styles.empty, { color: palette.foreground.tertiary }]}>
            {organizationError?.message ??
              error ??
              (alerts === null ? 'Loading alerts…' : 'No alerts match. Monitors you’re notified on show up here.')}
          </Text>
        }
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
  empty: {
    textAlign: 'center',
    fontSize: 15,
    padding: space.xxl,
  },
});
