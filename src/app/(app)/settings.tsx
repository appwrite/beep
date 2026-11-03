import { Alert, ScrollView, StyleSheet } from 'react-native';

import { useSession } from '@/auth/session';
import { Row, Section } from '@/components/section';
import { space } from '@/theme/tokens';
import { usePalette } from '@/theme/use-palette';

export default function Settings() {
  const palette = usePalette();
  const { user, signOut } = useSession();

  function confirmSignOut() {
    Alert.alert('Sign out?', 'This iPhone stops getting alerts until you sign in again.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign out', style: 'destructive', onPress: signOut },
    ]);
  }

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      style={{ backgroundColor: palette.background.default }}
      contentContainerStyle={styles.content}>
      <Section title="Account">
        <Row title={user?.name || 'Console account'} subtitle={user?.email} />
        <Row title="Sign out" destructive onPress={confirmSignOut} />
      </Section>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: space.l,
    gap: space.xxl,
  },
});
