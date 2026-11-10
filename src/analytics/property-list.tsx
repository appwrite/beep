import { useQuery } from '@tanstack/react-query';
import { StyleSheet, View } from 'react-native';

import { PropertyRow } from '@/analytics/property-row';
import { propertiesQuery } from '@/analytics/queries';
import type { ProjectScope } from '@/appwrite/client';
import { Label } from '@/components/label';
import { space } from '@/theme/tokens';
import { useLayout } from '@/theme/use-layout';

/**
 * A project's analytics properties. Many projects have none and the service depends on the plan, so the block
 * only appears once there's something in it, and stays away on an error.
 */
export function PropertyList({ project }: { project: ProjectScope | null }) {
  const layout = useLayout();
  const properties = useQuery(propertiesQuery(project));
  if (project === null || properties.data === undefined || properties.data.length === 0) {
    return null;
  }
  return (
    <View style={styles.block}>
      <Label inset>Analytics</Label>
      <View style={[styles.list, layout.wide && styles.grid]}>
        {properties.data.map((property) => (
          <View key={property.id} style={layout.wide && styles.half}>
            <PropertyRow project={project} property={property} />
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  block: {
    gap: space.s,
  },
  list: {
    gap: space.s,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: space.m,
    rowGap: space.m,
  },
  // Half the row less the gap, so an odd last property doesn't stretch across both columns.
  half: {
    flexBasis: '48%',
    flexGrow: 1,
    maxWidth: '49.4%',
  },
});
