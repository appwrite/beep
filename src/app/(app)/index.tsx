import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Platform, Pressable, RefreshControl, ScrollView, SectionList, StyleSheet, Text, View } from 'react-native';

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
  const { organization, error: organizationError, loaded, reload } = useOrganization();
  const [alerts, setAlerts] = useState<Alert[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<Filter>(everything);

  const organizationId = organization?.$id ?? null;

  // A filter belongs to one organization's alerts; switching organizations clears it.
  const [filtered, setFiltered] = useState(organizationId);
  if (filtered !== organizationId) {
    setFiltered(organizationId);
    setFilter(everything);
  }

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
    setRefreshing(true);
    await (organizationId === null ? reload() : load(organizationId));
    setRefreshing(false);
  }

  const shown = useMemo(() => sections((alerts ?? []).filter((alert) => matches(alert, filter))), [alerts, filter]);
  const scopes = useMemo(() => projects(alerts ?? []), [alerts]);
  const firing = (alerts ?? []).filter((alert) => alert.status === 'firing').length;

  const toggleScope = (scope: string) => setFilter({ ...filter, scope: filter.scope === scope ? 'all' : scope });

  return (
    <>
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
            {Platform.OS === 'android' ? (
              // Android has no toolbar menu, so the organization is picked from here.
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Organization: ${organization?.name ?? ''}`}
                onPress={() => router.push('/organizations')}
                style={styles.organization}>
                <Text style={[styles.organizationName, { color: palette.foreground.primary }]}>
                  {organization?.name ?? ' '}
                </Text>
                <SymbolView name={{ android: 'arrow_drop_down' }} size={22} tintColor={palette.foreground.primary} />
                <Text style={[styles.summary, styles.inline, { color: palette.foreground.secondary }]}>
                  {alerts === null ? '' : firing === 0 ? 'All clear' : `${firing} firing`}
                </Text>
              </Pressable>
            ) : (
              <Text style={[styles.summary, { color: palette.foreground.secondary }]}>
                {alerts === null ? ' ' : firing === 0 ? 'All clear' : `${firing} firing`}
              </Text>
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
  organization: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: space.l,
    paddingTop: space.s,
  },
  organizationName: {
    fontFamily: fonts.brand,
    fontWeight: '500',
    fontSize: 20,
  },
  inline: {
    marginLeft: 'auto',
    paddingHorizontal: 0,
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
