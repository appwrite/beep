import { Storage } from 'expo-sqlite/kv-store';
import { SymbolView } from 'expo-symbols';
import { useEffect, useRef, useState } from 'react';
import { Alert, AppState, Linking, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { type Access, getAccess, registerDevice } from '@/push/device';
import { space } from '@/theme/tokens';
import { usePalette } from '@/theme/use-palette';

/** Set once "Not now" is tapped, so the explanation doesn't come back on every launch. */
const dismissedKey = 'notificationsDismissed';

/**
 * Explains what Beep pushes before the system asks, and says so quietly when notifications are off.
 * Shows nothing once pushes are allowed.
 */
export function PermissionCard() {
  const palette = usePalette();
  const [access, setAccess] = useState<Access | null>(null);
  const [dismissed, setDismissed] = useState(true);
  const [busy, setBusy] = useState(false);
  const previous = useRef<Access | null>(null);

  useEffect(() => {
    Storage.getItem(dismissedKey)
      .then((value) => setDismissed(value !== null))
      .catch(() => setDismissed(false));
    const check = () =>
      getAccess()
        .then((next) => {
          // Turned on in the system settings: register now rather than on the next launch.
          if (next === 'granted' && previous.current !== null && previous.current !== 'granted') {
            registerDevice(false).catch((error: Error) => console.warn('Push registration failed:', error.message));
          }
          previous.current = next;
          setAccess(next);
        })
        .catch(() => undefined);
    check();
    const subscription = AppState.addEventListener('change', (state) => state === 'active' && check());
    return () => subscription.remove();
  }, []);

  async function enable() {
    setBusy(true);
    try {
      const permission = await registerDevice();
      const next = permission === 'granted' ? 'granted' : await getAccess();
      previous.current = next;
      setAccess(next);
    } catch (error) {
      Alert.alert('Couldn’t turn on notifications', error instanceof Error ? error.message : String(error));
    } finally {
      setBusy(false);
    }
  }

  function dismiss() {
    setDismissed(true);
    Storage.setItem(dismissedKey, '1').catch(() => undefined);
  }

  if (access === 'askable' && !dismissed) {
    return (
      <Card style={styles.card}>
        <View style={styles.heading}>
          <SymbolView
            name={{ ios: 'bell.badge', android: 'notifications' }}
            size={20}
            tintColor={palette.foreground.accent}
          />
          <Text accessibilityRole="header" style={[styles.title, { color: palette.foreground.primary }]}>
            Alerts and product updates
          </Text>
        </View>
        <Text style={[styles.body, { color: palette.foreground.secondary }]}>
          Get notified when a monitor fires or resolves and when Appwrite publishes a changelog entry. Choose which
          notifications you receive in Settings.
        </Text>
        <View style={styles.actions}>
          <Button title="Turn on notifications" loading={busy} onPress={enable} />
          <Button title="Not now" variant="secondary" disabled={busy} onPress={dismiss} />
        </View>
      </Card>
    );
  }

  if (access === 'denied') {
    return (
      <Card style={styles.card}>
        <View style={styles.heading}>
          <SymbolView
            name={{ ios: 'bell.slash', android: 'notifications_off' }}
            size={20}
            tintColor={palette.foreground.tertiary}
          />
          <Text accessibilityRole="header" style={[styles.title, { color: palette.foreground.primary }]}>
            Notifications are off
          </Text>
        </View>
        <Text style={[styles.body, { color: palette.foreground.secondary }]}>
          You won’t hear about alerts until you allow notifications for Beep in your device settings.
        </Text>
        <View style={styles.actions}>
          <Button title="Open settings" variant="secondary" onPress={() => Linking.openSettings()} />
        </View>
      </Card>
    );
  }

  return null;
}

const styles = StyleSheet.create({
  card: {
    gap: space.s,
  },
  heading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.s,
  },
  title: {
    flex: 1,
    fontSize: 17,
    fontWeight: '600',
  },
  body: {
    fontSize: 15,
    lineHeight: 21,
  },
  actions: {
    marginTop: space.s,
    gap: space.s,
  },
});
