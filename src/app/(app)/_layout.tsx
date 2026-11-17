import { Stack } from 'expo-router';

import { OrganizationProvider } from '@/organizations/context';
import { usePush } from '@/push/use-push';
import { Shortcuts } from '@/shortcuts/shortcuts';
import { useHeader } from '@/theme/use-header';

export default function AppLayout() {
  usePush();
  const header = useHeader();
  return (
    <OrganizationProvider>
      <Shortcuts />
      <Stack screenOptions={header}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="organizations" options={{ title: 'Organization', presentation: 'modal' }} />
        <Stack.Screen name="settings" options={{ presentation: 'modal', headerShown: false }} />
        <Stack.Screen name="snooze" options={{ title: 'Snooze notifications', presentation: 'modal' }} />
        <Stack.Screen name="demo-push" options={{ headerShown: false }} />
      </Stack>
    </OrganizationProvider>
  );
}
