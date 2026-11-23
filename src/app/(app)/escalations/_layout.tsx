import { router, Stack } from 'expo-router';
import { Platform } from 'react-native';

import { HeaderButton } from '@/components/header-button';
import { useHeader } from '@/theme/use-header';

/**
 * Escalations is a sheet with its own stack, opened from the organization menu, an alert or a monitor, so editing one
 * pushes inside it. The screens it opens on close it.
 */
export default function EscalationsLayout() {
  const header = useHeader({ sides: true });
  const close =
    Platform.OS === 'ios'
      ? {}
      : {
          headerLeft: () => (
            <HeaderButton icon={{ android: 'arrow_back' }} label="Back" onPress={() => router.back()} />
          ),
        };
  const done =
    Platform.OS === 'ios' ? (
      <Stack.Toolbar placement="right">
        <Stack.Toolbar.Button variant="done" onPress={() => router.back()}>
          Done
        </Stack.Toolbar.Button>
      </Stack.Toolbar>
    ) : null;
  return (
    <Stack screenOptions={header}>
      <Stack.Screen name="index" options={{ title: 'Escalations', ...close }}>
        {done}
      </Stack.Screen>
      <Stack.Screen name="assign" options={{ title: 'Escalation', ...close }}>
        {done}
      </Stack.Screen>
      <Stack.Screen name="[id]" options={{ title: 'Escalation' }} />
    </Stack>
  );
}
