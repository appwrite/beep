import { Stack } from 'expo-router';

import { largeTitles } from '@/theme/platform';
import { useHeader } from '@/theme/use-header';

/** Opening a detail from a push or link still has the list to go back to. */
export const unstable_settings = { anchor: 'index' };

export default function UpdatesLayout() {
  const header = useHeader({ sides: true });
  return (
    <Stack screenOptions={header}>
      <Stack.Screen name="index" options={{ title: 'Updates', headerLargeTitle: largeTitles }} />
      <Stack.Screen name="[slug]" options={{ title: 'Changelog' }} />
    </Stack>
  );
}
