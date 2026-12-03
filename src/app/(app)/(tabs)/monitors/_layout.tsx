import { Stack } from 'expo-router';

import { largeTitles } from '@/theme/platform';
import { useHeader } from '@/theme/use-header';

/** Opening a monitor from a link still has the list to go back to. */
export const unstable_settings = { anchor: 'index' };

export default function MonitorsLayout() {
  const header = useHeader({ sides: true });
  return (
    <Stack screenOptions={header}>
      <Stack.Screen name="index" options={{ title: 'Monitors', headerLargeTitle: largeTitles }} />
      <Stack.Screen name="[id]" options={{ title: 'Monitor' }} />
    </Stack>
  );
}
