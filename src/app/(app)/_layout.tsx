import { router, Stack } from 'expo-router';

import { OrganizationProvider, useOrganization } from '@/alerts/organization';
import { usePush } from '@/push/use-push';
import { useHeader } from '@/theme/use-header';

export default function AppLayout() {
  usePush();
  return (
    <OrganizationProvider>
      <AppStack />
    </OrganizationProvider>
  );
}

/** The alerts list's toolbars live on its screen here, so they don't carry over to screens pushed above it. */
function AppStack() {
  const header = useHeader();
  const { organizations, organization, select } = useOrganization();
  return (
    <Stack screenOptions={header}>
      <Stack.Screen name="index" options={{ title: 'Alerts', headerLargeTitle: true }}>
        <Stack.Toolbar placement="left">
          <Stack.Toolbar.Menu title={organization?.name ?? 'Organization'}>
            {organizations.map((entry) => (
              <Stack.Toolbar.MenuAction
                key={entry.$id}
                isOn={entry.$id === organization?.$id}
                onPress={() => select(entry.$id)}>
                {entry.name}
              </Stack.Toolbar.MenuAction>
            ))}
          </Stack.Toolbar.Menu>
        </Stack.Toolbar>
        <Stack.Toolbar placement="right">
          <Stack.Toolbar.Button
            icon="gearshape"
            accessibilityLabel="Settings"
            onPress={() => router.push('/settings')}
          />
        </Stack.Toolbar>
      </Stack.Screen>
      <Stack.Screen name="alerts/[id]" options={{ title: 'Alert' }} />
      <Stack.Screen name="settings" options={{ title: 'Settings', presentation: 'modal' }}>
        <Stack.Toolbar placement="right">
          <Stack.Toolbar.Button variant="done" onPress={() => router.back()}>
            Done
          </Stack.Toolbar.Button>
        </Stack.Toolbar>
      </Stack.Screen>
    </Stack>
  );
}
