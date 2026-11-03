import { router, Stack } from 'expo-router';
import { ScrollView, StyleSheet, Text } from 'react-native';

import { useSession } from '@/auth/session';
import { fonts, space } from '@/theme/tokens';
import { usePalette } from '@/theme/use-palette';

export default function Alerts() {
  const palette = usePalette();
  const { user } = useSession();
  return (
    <>
      <Stack.Toolbar placement="right">
        <Stack.Toolbar.Button icon="gearshape" accessibilityLabel="Settings" onPress={() => router.push('/settings')} />
      </Stack.Toolbar>
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content}>
        <Text style={[styles.title, { color: palette.foreground.primary }]}>
          Signed in as {user?.name || user?.email}
        </Text>
        <Text style={[styles.body, { color: palette.foreground.secondary }]}>Your alerts will show here.</Text>
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: space.xl,
    gap: space.s,
  },
  title: {
    fontFamily: fonts.brand,
    fontSize: 22,
  },
  body: {
    fontSize: 15,
  },
});
