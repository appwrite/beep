import { Stack } from 'expo-router';

import { OrganizationProvider } from '@/alerts/organization';
import { usePush } from '@/push/use-push';
import { useHeader } from '@/theme/use-header';

export default function AppLayout() {
  usePush();
  const header = useHeader();
  return (
    <OrganizationProvider>
      <Stack screenOptions={header}>
        <Stack.Screen name="index" options={{ title: 'Alerts', headerLargeTitle: true }} />
        <Stack.Screen name="alerts/[id]" options={{ title: 'Alert' }} />
        <Stack.Screen name="settings" options={{ title: 'Settings', presentation: 'modal' }} />
      </Stack>
    </OrganizationProvider>
  );
}
