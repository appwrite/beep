import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';

import { BlankRow, BreakdownHead, BreakdownNote, BreakdownRow, figureOf } from '@/analytics/breakdown-row';
import { columnHeading, percent, valueLabel } from '@/analytics/format';
import type { BreakdownPanel, Property } from '@/analytics/model';
import { breakdownQuery, refreshAnalytics } from '@/analytics/queries';
import type { ProjectScope } from '@/appwrite/client';
import { Chip } from '@/components/chip';
import { radius, space } from '@/theme/tokens';
import { useLayout } from '@/theme/use-layout';
import { usePalette } from '@/theme/use-palette';
import { compact } from '@/usage/format';
import { type RangeId, rangeIds, ranges } from '@/usage/series';

/** The most the API ranks in one request. */
const limit = 100;

const blanks = Array.from({ length: 10 }, (_, index) => index);

type Props = {
  project: ProjectScope;
  property: Property;
  panel: BreakdownPanel;
  tabId: string | undefined;
  range: RangeId;
};

/**
 * A panel's whole ranked list, with its range and tab still changeable. The rows run in one card, so each draws
 * its own part of the border: the heading the top, the last row the bottom.
 */
export function BreakdownList({ project, property, panel, tabId: initialTab, range: initialRange }: Props) {
  const palette = usePalette();
  const layout = useLayout();
  const client = useQueryClient();
  const [range, setRange] = useState(initialRange);
  const [tabId, setTabId] = useState(initialTab);
  const tab = panel.tabs.find((entry) => entry.id === tabId) ?? panel.tabs[0];
  const breakdown = useQuery(breakdownQuery(project, property.id, tab, range, limit));
  const rows = breakdown.data ?? [];
  const top = Math.max(rows[0] === undefined ? 0 : figureOf(rows[0], tab), 1);
  // Visitors split cleanly by these dimensions, so each row's part of the listed total means something.
  const whole = tab.column === 'Visitors' ? rows.reduce((total, row) => total + row.visitors, 0) : 0;
  const unit = tab.column.toLowerCase();
  const sides = { backgroundColor: palette.background.primary, borderColor: palette.border.neutral };

  const [refreshing, setRefreshing] = useState(false);
  async function refresh() {
    setRefreshing(true);
    await refreshAnalytics(client, project.id, property.id);
    setRefreshing(false);
  }

  return (
    <FlatList
      contentInsetAdjustmentBehavior="automatic"
      style={{ backgroundColor: palette.background.default }}
      contentContainerStyle={[styles.list, layout.reading]}
      data={rows}
      keyExtractor={(row, index) => `${index}-${row.value}`}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}
      ListHeaderComponent={
        <View style={styles.header}>
          <View style={styles.chips}>
            {rangeIds.map((entry) => (
              <Chip
                key={entry}
                label={ranges[entry].label}
                selected={range === entry}
                onPress={() => setRange(entry)}
              />
            ))}
          </View>
          {panel.tabs.length > 1 && (
            <View style={styles.chips}>
              {panel.tabs.map((entry) => (
                <Chip
                  key={entry.id}
                  label={entry.label}
                  selected={entry.id === tab.id}
                  onPress={() => setTabId(entry.id)}
                />
              ))}
            </View>
          )}
          <View style={[styles.top, sides]}>
            <BreakdownHead heading={columnHeading(tab, property.type)} column={tab.column} />
          </View>
        </View>
      }
      ListEmptyComponent={
        <View style={[styles.side, styles.bottom, sides]}>
          {breakdown.isError ? (
            <BreakdownNote text={`Couldn’t load ${tab.label.toLowerCase()}.`} />
          ) : breakdown.data === undefined ? (
            blanks.map((index) => <BlankRow key={index} divided={index > 0} />)
          ) : (
            <BreakdownNote text="Nothing in this range." />
          )}
        </View>
      }
      renderItem={({ item, index }) => {
        const label = valueLabel(tab.dimension, item.value);
        const value = compact(figureOf(item, tab));
        const share = whole === 0 ? undefined : percent((item.visitors / whole) * 100);
        return (
          <View style={[styles.side, index === rows.length - 1 && styles.bottom, sides]}>
            <BreakdownRow
              label={label}
              value={value}
              fraction={figureOf(item, tab) / top}
              share={share}
              spoken={`${label}, ${value} ${unit}${share === undefined ? '' : `, ${share} of those listed`}`}
              divided={index > 0}
            />
          </View>
        );
      }}
    />
  );
}

const styles = StyleSheet.create({
  list: {
    padding: space.l,
    paddingBottom: space.xxl,
  },
  header: {
    gap: space.l,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space.s,
  },
  top: {
    borderTopLeftRadius: radius.l,
    borderTopRightRadius: radius.l,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: 0,
    overflow: 'hidden',
  },
  side: {
    borderLeftWidth: StyleSheet.hairlineWidth,
    borderRightWidth: StyleSheet.hairlineWidth,
  },
  bottom: {
    borderBottomLeftRadius: radius.l,
    borderBottomRightRadius: radius.l,
    borderCurve: 'continuous',
    borderBottomWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
});
