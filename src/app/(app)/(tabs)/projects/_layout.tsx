import { Stack } from 'expo-router';
import { Platform } from 'react-native';

import { useHeader } from '@/theme/use-header';

/** Opening a detail from a push or link still has the list to go back to. */
export const unstable_settings = { anchor: 'index' };

export default function ProjectsLayout() {
  const header = useHeader({ sides: true });
  return (
    <Stack screenOptions={header}>
      <Stack.Screen name="index" options={{ title: 'Projects', headerLargeTitle: Platform.OS === 'ios' }} />
      <Stack.Screen name="[id]/index" options={{ title: 'Project' }} />
      <Stack.Screen name="[id]/analytics/[propertyId]/index" options={{ title: 'Analytics' }} />
      <Stack.Screen name="[id]/analytics/[propertyId]/[panel]" options={{ title: 'Breakdown' }} />
    </Stack>
  );
}
