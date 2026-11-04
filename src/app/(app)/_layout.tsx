import { router, Stack } from 'expo-router';
import { Platform } from 'react-native';

import { OrganizationProvider, useOrganization } from '@/alerts/organization';
import { usePush } from '@/push/use-push';
import { HeaderButton } from '@/components/header-button';
import { useHeader } from '@/theme/use-header';

export default function AppLayout() {
  usePush();
  return (
    <OrganizationProvider>
      <AppStack />
    </OrganizationProvider>
  );
}

/**
 * The alerts list's toolbars live on its screen here, so they don't carry over to screens pushed above it.
 * iOS gets native toolbars (Liquid Glass); Android a Material icon button, with the organization picker
 * under the title.
 */
function AppStack() {
  const header = useHeader();
  const { organizations, organization, select } = useOrganization();
  return (
    <Stack screenOptions={header}>
      {Platform.OS === 'ios' ? (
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
      ) : (
        <Stack.Screen
          name="index"
          options={{
            title: 'Alerts',
            headerRight: () => (
              <HeaderButton icon={{ android: 'settings' }} label="Settings" onPress={() => router.push('/settings')} />
            ),
          }}
        />
      )}
      <Stack.Screen name="alerts/[id]" options={{ title: 'Alert' }} />
      <Stack.Screen name="organizations" options={{ title: 'Organization', presentation: 'modal' }} />
      <Stack.Screen name="settings" options={{ presentation: 'modal', headerShown: false }} />
    </Stack>
  );
}
