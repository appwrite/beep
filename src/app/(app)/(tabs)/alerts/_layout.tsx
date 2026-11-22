import { Stack } from 'expo-router';

import { largeTitles } from '@/theme/platform';
import { useHeader } from '@/theme/use-header';

/** Opening a detail from a push or link still has the list to go back to. */
export const unstable_settings = { anchor: 'index' };

export default function AlertsLayout() {
  const header = useHeader({ sides: true });
  return (
    <Stack screenOptions={header}>
      <Stack.Screen name="index" options={{ title: 'Alerts', headerLargeTitle: largeTitles }} />
      <Stack.Screen name="[id]" options={{ title: 'Alert' }} />
      <Stack.Screen name="monitors/[id]" options={{ title: 'Monitor' }} />
    </Stack>
  );
}
