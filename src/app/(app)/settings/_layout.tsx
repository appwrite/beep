import { router, Stack } from 'expo-router';
import { Platform } from 'react-native';

import { HeaderButton } from '@/components/header-button';
import { useHeader } from '@/theme/use-header';

/** Settings is a sheet with its own stack, so critical-alert setup pushes inside it. */
export default function SettingsLayout() {
  const header = useHeader({ sides: true });
  return (
    <Stack screenOptions={header}>
      {Platform.OS === 'ios' ? (
        <Stack.Screen name="index" options={{ title: 'Settings' }}>
          <Stack.Toolbar placement="right">
            <Stack.Toolbar.Button variant="done" onPress={() => router.back()}>
              Done
            </Stack.Toolbar.Button>
          </Stack.Toolbar>
        </Stack.Screen>
      ) : (
        // Android opens Settings as a full screen; it's the first screen of its stack, so the back arrow is ours.
        <Stack.Screen
          name="index"
          options={{
            title: 'Settings',
            headerLeft: () => (
              <HeaderButton icon={{ android: 'arrow_back' }} label="Back" onPress={() => router.back()} />
            ),
          }}
        />
      )}
      <Stack.Screen name="font-licenses" options={{ title: 'Font licenses' }} />
      <Stack.Screen name="critical" options={{ title: 'Critical alerts' }} />
    </Stack>
  );
}
