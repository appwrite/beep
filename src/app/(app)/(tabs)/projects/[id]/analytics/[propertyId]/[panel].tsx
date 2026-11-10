import { Stack, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { BreakdownList } from '@/analytics/breakdown-list';
import { breakdownPanels } from '@/analytics/model';
import { useProperty } from '@/analytics/use-property';
import { useLeaveOnSwitch } from '@/organizations/use-leave-on-switch';
import { usePalette } from '@/theme/use-palette';
import { rangeIds } from '@/usage/series';

/** One breakdown panel in full, opened from its panel's See all. */
export default function BreakdownDetail() {
  const palette = usePalette();
  const params = useLocalSearchParams<{
    id: string;
    propertyId: string;
    panel: string;
    tab?: string;
    range?: string;
  }>();
  const { organizationId, project, property } = useProperty(params.id, params.propertyId);
  useLeaveOnSwitch(organizationId);

  const panel =
    property === null ? undefined : breakdownPanels[property.type].find((entry) => entry.id === params.panel);
  if (project === null || property === null || panel === undefined) {
    return <View style={{ flex: 1, backgroundColor: palette.background.default }} />;
  }
  const range = rangeIds.find((entry) => entry === params.range) ?? '24h';

  return (
    <>
      <Stack.Title>{panel.title}</Stack.Title>
      <BreakdownList project={project} property={property} panel={panel} tabId={params.tab} range={range} />
    </>
  );
}
