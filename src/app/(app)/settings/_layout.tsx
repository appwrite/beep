import { router, Stack } from 'expo-router';

import { useHeader } from '@/theme/use-header';

/** Settings is a sheet with its own stack, so critical-alert setup pushes inside it. */
export default function SettingsLayout() {
  const header = useHeader();
  return (
    <Stack screenOptions={header}>
      <Stack.Screen name="index" options={{ title: 'Settings' }}>
        <Stack.Toolbar placement="right">
          <Stack.Toolbar.Button variant="done" onPress={() => router.back()}>
            Done
          </Stack.Toolbar.Button>
        </Stack.Toolbar>
      </Stack.Screen>
      <Stack.Screen name="critical" options={{ title: 'Critical alerts' }} />
    </Stack>
  );
}
