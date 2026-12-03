import { router, Stack } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { Platform, Pressable, StyleSheet, Text } from 'react-native';

import { HeaderButton } from '@/components/header-button';
import { useOrganization } from '@/organizations/context';
import { fonts, space } from '@/theme/tokens';
import { usePalette } from '@/theme/use-palette';

/**
 * A tab's header controls. iOS gets native toolbars (Liquid Glass) with the organization menu; Android a
 * Material icon button, with the picker in `OrganizationPicker` under the title.
 */
export function ScreenToolbar({ organizations: picker = true }: { organizations?: boolean }) {
  const { organizations, organization, select } = useOrganization();
  if (Platform.OS !== 'ios') {
    return (
      <Stack.Screen
        options={{
          headerRight: () => (
            <HeaderButton icon={{ android: 'settings' }} label="Settings" onPress={() => router.push('/settings')} />
          ),
        }}
      />
    );
  }
  return (
    <>
      {picker && (
        <Stack.Toolbar placement="left">
          <Stack.Toolbar.Menu title="Organizations">
            <Stack.Toolbar.Label>{organization?.name ?? 'Organization'}</Stack.Toolbar.Label>
            {organizations.map((entry) => (
              <Stack.Toolbar.MenuAction
                key={entry.$id}
                isOn={entry.$id === organization?.$id}
                onPress={() => select(entry.$id)}>
                {entry.name}
              </Stack.Toolbar.MenuAction>
            ))}
            {organization !== null && (
              <Stack.Toolbar.Menu inline title={organization.name}>
                <Stack.Toolbar.MenuAction
                  icon="person.3.sequence"
                  subtitle="Who an alert notifies, step by step"
                  onPress={() => router.push('/escalations')}>
                  Escalations
                </Stack.Toolbar.MenuAction>
              </Stack.Toolbar.Menu>
            )}
          </Stack.Toolbar.Menu>
        </Stack.Toolbar>
      )}
      <Stack.Toolbar placement="right">
        <Stack.Toolbar.Button icon="gearshape" accessibilityLabel="Settings" onPress={() => router.push('/settings')} />
      </Stack.Toolbar>
    </>
  );
}

/** Android's organization control at the top of a tab, with an optional summary beside it. */
export function OrganizationPicker({ summary }: { summary?: string }) {
  const palette = usePalette();
  const { organization } = useOrganization();
  if (Platform.OS !== 'android') {
    return null;
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Organization: ${organization?.name ?? ''}`}
      onPress={() => router.push('/organizations')}
      style={styles.row}>
      <Text style={[styles.name, { color: palette.foreground.primary }]}>{organization?.name ?? ' '}</Text>
      <SymbolView name={{ android: 'arrow_drop_down' }} size={22} tintColor={palette.foreground.primary} />
      {summary !== undefined && (
        <Text style={[styles.summary, { color: palette.foreground.secondary }]}>{summary}</Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: space.l,
    paddingTop: space.s,
  },
  name: {
    fontFamily: fonts.brand,
    fontWeight: '500',
    fontSize: 20,
  },
  summary: {
    fontSize: 15,
    marginLeft: 'auto',
  },
});
