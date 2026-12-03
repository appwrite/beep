import { useQuery } from '@tanstack/react-query';
import { SymbolView } from 'expo-symbols';
import { useEffect, useState } from 'react';
import { Alert, AppState, Linking, StyleSheet, Text, View } from 'react-native';

import { track } from '@/analytics/tracker';
import { Button } from '@/components/button';
import { useOrganization } from '@/organizations/context';
import { projectsQuery } from '@/projects/api';
import { type Access, getAccess, registerDevice } from '@/push/device';
import { next } from '@/setup/flow';
import { SetupScreen } from '@/setup/screen';
import { deviceName, settingsName, systemName } from '@/theme/platform';
import { pink, radius, space } from '@/theme/tokens';
import { usePalette } from '@/theme/use-palette';

/**
 * The notification ask, after the person has chosen what to hear. One button, as Apple asks of a screen before its
 * prompt: the system's own Allow and Don't Allow are the choice. Refused for good, it points to the system's settings.
 */
export default function SetupNotifications() {
  const palette = usePalette();
  const { organization } = useOrganization();
  const projects = useQuery(projectsQuery(organization?.$id ?? null));
  const [access, setAccess] = useState<Access | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const check = () => getAccess().then(setAccess);
    check();
    // Turned on in the system's settings meanwhile: carry on from there.
    const subscription = AppState.addEventListener('change', (state) => state === 'active' && check());
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    if (access === 'granted') {
      registerDevice(false)
        .then(() => next('notifications'))
        .catch((error: Error) => Alert.alert('Couldn’t turn on notifications', error.message));
    }
  }, [access]);

  async function allow() {
    setBusy(true);
    try {
      const permission = await registerDevice();
      track('setup_permission', { props: { kind: 'notifications', result: permission } });
      setAccess(permission === 'granted' ? 'granted' : await getAccess());
    } catch (error) {
      Alert.alert('Couldn’t turn on notifications', error instanceof Error ? error.message : String(error));
    } finally {
      setBusy(false);
    }
  }

  if (access === 'denied') {
    return (
      <SetupScreen
        icon={{ ios: 'bell.slash', android: 'notifications_off' }}
        tone="critical"
        title="Notifications are off"
        body={`Beep can’t alert this ${deviceName} until notifications are allowed in ${settingsName}. Everything else in Beep still works.`}
        actions={
          <>
            <Button title={`Open ${settingsName}`} onPress={() => void Linking.openSettings()} />
            <Button
              title="Continue without notifications"
              variant="secondary"
              onPress={() => void next('notifications')}
            />
          </>
        }
      />
    );
  }

  const project = projects.data?.[0]?.name ?? 'storefront-prod';
  return (
    <SetupScreen
      icon={{ ios: 'bell.badge', android: 'notifications_active' }}
      title="Turn on notifications"
      body={`Alerts reach this ${deviceName} the moment a monitor fires, with Acknowledge and Snooze right on the notification. ${systemName} asks next.`}
      actions={<Button title="Continue" loading={busy} disabled={access === null} onPress={allow} />}>
      <View
        accessible
        accessibilityLabel={`Example notification: Bandwidth above 80 percent on ${project}`}
        style={[styles.preview, { backgroundColor: palette.surface.card, borderColor: palette.surface.edge }]}>
        <View style={[styles.icon, { backgroundColor: pink[500] }]}>
          <SymbolView name={{ ios: 'bell.fill', android: 'notifications' }} size={16} tintColor="#FFFFFF" />
        </View>
        <View style={styles.text}>
          <View style={styles.heading}>
            <Text style={[styles.title, { color: palette.foreground.primary }]} numberOfLines={1}>
              [Warning] Bandwidth above 80% on {project}
            </Text>
            <Text style={[styles.time, { color: palette.foreground.tertiary }]}>now</Text>
          </View>
          <Text style={[styles.body, { color: palette.foreground.secondary }]} numberOfLines={2}>
            1.7 TB of the plan’s 2 TB used this month. {organization?.name ?? ''}
          </Text>
        </View>
      </View>
    </SetupScreen>
  );
}

const styles = StyleSheet.create({
  preview: {
    flexDirection: 'row',
    gap: space.m,
    padding: space.m,
    borderRadius: radius.l,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
  },
  icon: {
    width: 34,
    height: 34,
    borderRadius: radius.s,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    flex: 1,
    gap: 2,
  },
  heading: {
    flexDirection: 'row',
    gap: space.s,
  },
  title: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
  },
  time: {
    fontSize: 13,
  },
  body: {
    fontSize: 14,
    lineHeight: 19,
  },
});
