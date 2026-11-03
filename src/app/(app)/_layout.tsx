import { Stack } from 'expo-router';

import { pink } from '@/theme/tokens';

export default function AppLayout() {
  return (
    <Stack screenOptions={{ headerTintColor: pink[500] }}>
      <Stack.Screen name="index" options={{ title: 'Alerts', headerLargeTitle: true }} />
      <Stack.Screen name="settings" options={{ title: 'Settings', presentation: 'modal' }} />
    </Stack>
  );
}
