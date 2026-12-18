import { router, Stack } from 'expo-router';
import { useEffect } from 'react';
import { Platform } from 'react-native';

import { OrganizationProvider } from '@/organizations/context';
import { usePush } from '@/push/use-push';
import { useTray } from '@/push/use-tray';
import { isSetUp } from '@/setup/state';
import { Shortcuts } from '@/shortcuts/shortcuts';
import { useHeader } from '@/theme/use-header';

export default function AppLayout() {
  usePush();
  useTray();
  const header = useHeader();
  // A new install opens on setup; it closes into Home, which keeps a checklist of anything skipped.
  useEffect(() => {
    if (!isSetUp()) {
      router.push('/setup');
    }
  }, []);
  return (
    <OrganizationProvider>
      <Shortcuts />
      <Stack screenOptions={header}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="organizations" options={{ title: 'Organization', presentation: 'modal' }} />
        <Stack.Screen name="settings" options={{ presentation: 'modal', headerShown: false }} />
        <Stack.Screen name="escalations" options={{ presentation: 'modal', headerShown: false }} />
        <Stack.Screen name="snooze" options={{ title: 'Snooze notifications', presentation: 'modal' }} />
        <Stack.Screen
          name="threshold"
          options={{
            presentation: 'formSheet',
            headerShown: false,
            sheetAllowedDetents: 'fitToContents',
            sheetGrabberVisible: true,
            sheetCornerRadius: Platform.OS === 'android' ? 28 : undefined,
          }}
        />
        <Stack.Screen name="demo-push" options={{ headerShown: false }} />
        <Stack.Screen
          name="setup"
          options={{ headerShown: false, presentation: 'fullScreenModal', gestureEnabled: false }}
        />
      </Stack>
    </OrganizationProvider>
  );
}
