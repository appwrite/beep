import { useQuery } from '@tanstack/react-query';
import { StyleSheet, Text, View } from 'react-native';

import { type Property, propertyState } from '@/analytics/model';
import { liveQuery } from '@/analytics/queries';
import type { ProjectScope } from '@/appwrite/client';
import { space } from '@/theme/tokens';
import { usePalette } from '@/theme/use-palette';

/**
 * Visitors in the last five minutes. Agents have no visitors, and a property that's off or hasn't heard from
 * anything has no one to count, so it only shows for one that's tracking.
 */
export function Live({ project, property }: { project: ProjectScope | null; property: Property | null }) {
  const palette = usePalette();
  const shown = property !== null && property.type !== 'agent' && propertyState(property) === 'live';
  const live = useQuery({ ...liveQuery(project, property?.id ?? ''), enabled: shown });
  if (!shown || live.data === undefined) {
    return null;
  }
  return (
    <View
      accessible
      accessibilityLabel={`${live.data} ${live.data === 1 ? 'visitor' : 'visitors'} in the last 5 minutes`}
      style={styles.live}>
      <View style={[styles.dot, { backgroundColor: palette.foreground.success }]} />
      <Text style={[styles.label, { color: palette.foreground.secondary }]}>{live.data} online</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  live: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  label: {
    fontSize: 14,
    fontVariant: ['tabular-nums'],
  },
});
