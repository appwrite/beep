import { Stack } from 'expo-router';

import { usePush } from '@/push/use-push';
import { useHeader } from '@/theme/use-header';

export default function AppLayout() {
  usePush();
  const header = useHeader();
  return (
    <Stack screenOptions={header}>
      <Stack.Screen name="index" options={{ title: 'Alerts', headerLargeTitle: true }} />
      <Stack.Screen name="alerts/[id]" options={{ title: 'Alert' }} />
      <Stack.Screen name="settings" options={{ title: 'Settings', presentation: 'modal' }} />
    </Stack>
  );
}
