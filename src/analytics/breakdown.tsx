import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { BlankRow, BreakdownHead, BreakdownNote, BreakdownRow, figureOf, SeeAll } from '@/analytics/breakdown-row';
import { columnHeading, valueLabel } from '@/analytics/format';
import type { BreakdownPanel, Property } from '@/analytics/model';
import { breakdownQuery } from '@/analytics/queries';
import type { ProjectScope } from '@/appwrite/client';
import { Chip } from '@/components/chip';
import { Label } from '@/components/label';
import { radius, space } from '@/theme/tokens';
import { usePalette } from '@/theme/use-palette';
import { compact } from '@/usage/format';
import type { RangeId } from '@/usage/series';

/** The rows a panel shows before it offers the rest on their own screen. */
const shown = 5;

const blanks = Array.from({ length: shown }, (_, index) => index);

type Props = { project: ProjectScope; property: Property; panel: BreakdownPanel; range: RangeId };

/**
 * One of the console's breakdown panels: the top values of its selected tab. It asks for one more row than it
 * shows, to know whether there's a rest to offer, and only fetches the tab that's selected.
 */
export function Breakdown({ project, property, panel, range }: Props) {
  const palette = usePalette();
  const [tabId, setTabId] = useState(panel.tabs[0].id);
  const tab = panel.tabs.find((entry) => entry.id === tabId) ?? panel.tabs[0];
  const breakdown = useQuery(breakdownQuery(project, property.id, tab, range, shown + 1));
  const rows = breakdown.data?.slice(0, shown) ?? [];
  const top = Math.max(rows[0] === undefined ? 0 : figureOf(rows[0], tab), 1);
  const unit = tab.column.toLowerCase();

  return (
    <View style={styles.block}>
      <Label inset>{panel.title}</Label>
      {panel.tabs.length > 1 && (
        <View style={styles.tabs}>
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
      <View style={[styles.card, { backgroundColor: palette.background.primary, borderColor: palette.border.neutral }]}>
        <BreakdownHead heading={columnHeading(tab, property.type)} column={tab.column} />
        {breakdown.isError ? (
          <BreakdownNote text={`Couldn’t load ${tab.label.toLowerCase()}.`} />
        ) : breakdown.data === undefined ? (
          blanks.map((index) => <BlankRow key={index} divided={index > 0} />)
        ) : rows.length === 0 ? (
          <BreakdownNote text="Nothing in this range." />
        ) : (
          rows.map((row, index) => {
            const label = valueLabel(tab.dimension, row.value);
            const value = compact(figureOf(row, tab));
            return (
              <BreakdownRow
                key={`${index}-${row.value}`}
                label={label}
                value={value}
                fraction={figureOf(row, tab) / top}
                spoken={`${label}, ${value} ${unit}`}
                divided={index > 0}
              />
            );
          })
        )}
        {(breakdown.data?.length ?? 0) > shown && (
          <SeeAll
            label={`See all ${tab.label.toLowerCase()}`}
            onPress={() =>
              router.push({
                pathname: '/projects/[id]/analytics/[propertyId]/[panel]',
                params: { id: project.id, propertyId: property.id, panel: panel.id, tab: tab.id, range },
              })
            }
          />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  block: {
    gap: space.s,
  },
  // Wraps rather than scrolls, as a panel has at most three short tabs and sits in a column on a wide screen.
  tabs: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space.s,
  },
  card: {
    borderRadius: radius.l,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
});
