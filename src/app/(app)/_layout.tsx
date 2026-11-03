import { Stack } from 'expo-router';

import { useHeader } from '@/theme/use-header';

export default function AppLayout() {
  const header = useHeader();
  return (
    <Stack screenOptions={header}>
      <Stack.Screen name="index" options={{ title: 'Alerts', headerLargeTitle: true }} />
      <Stack.Screen name="settings" options={{ title: 'Settings', presentation: 'modal' }} />
    </Stack>
  );
}
