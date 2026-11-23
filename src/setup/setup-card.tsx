import { useFocusEffect } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useCallback, useRef, useState } from 'react';
import { AppState, Linking, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { type Critical, entitled, getCritical } from '@/critical/permission';
import { type Access, getAccess, registerDevice } from '@/push/device';
import { open, type Step } from '@/setup/flow';
import { hide, isChecked, isHidden } from '@/setup/state';
import { deviceName } from '@/theme/platform';
import { space } from '@/theme/tokens';
import { usePalette } from '@/theme/use-palette';

type Item = { title: string; done: boolean; step: Step };

/**
 * Home's setup checklist: what this device still lacks of notifications, critical alerts and a test that arrived,
 * with a button back into setup at the first of them. Says so quietly when notifications are off for good, and shows
 * nothing once everything is done or the person hides it.
 */
export function SetupCard() {
  const palette = usePalette();
  const [access, setAccess] = useState<Access | null>(null);
  const [critical, setCritical] = useState<Critical | null>(null);
  const [checked, setChecked] = useState(isChecked);
  const [hidden, setHidden] = useState(isHidden);
  const previous = useRef<Access | null>(null);

  // Read again on coming back from setup or from the system's settings.
  useFocusEffect(
    useCallback(() => {
      const check = () => {
        setChecked(isChecked());
        getCritical().then(setCritical);
        getAccess()
          .then((next) => {
            // Turned on in the system's settings: register now rather than on the next launch.
            if (next === 'granted' && previous.current !== null && previous.current !== 'granted') {
              registerDevice(false).catch((error: Error) => console.warn('Push registration failed:', error.message));
            }
            previous.current = next;
            setAccess(next);
          })
          .catch(() => undefined);
      };
      check();
      const subscription = AppState.addEventListener('change', (state) => state === 'active' && check());
      return () => subscription.remove();
    }, []),
  );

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

  const items: Item[] = [
    { title: 'Turn on notifications', done: access === 'granted', step: 'notifications' },
    ...(entitled
      ? [{ title: 'Ring critical alerts on silent', done: critical === 'allowed', step: 'critical' as const }]
      : []),
    { title: `Send a test alert to this ${deviceName}`, done: checked, step: 'check' },
  ];
  const left = items.filter((item) => !item.done);
  if (hidden || access === null || critical === null || left.length === 0) {
    return null;
  }

  return (
    <Card style={styles.card}>
      <View style={styles.heading}>
        <SymbolView name={{ ios: 'checklist', android: 'checklist' }} size={20} tintColor={palette.foreground.accent} />
        <Text accessibilityRole="header" style={[styles.title, { color: palette.foreground.primary }]}>
          Finish setting up
        </Text>
        <Text style={[styles.count, { color: palette.foreground.tertiary }]}>
          {items.length - left.length} of {items.length} done
        </Text>
      </View>
      <View style={styles.items}>
        {items.map((item) => (
          <View
            key={item.step}
            accessible
            accessibilityLabel={`${item.title}, ${item.done ? 'done' : 'to do'}`}
            style={styles.item}>
            <SymbolView
              name={
                item.done
                  ? { ios: 'checkmark.circle.fill', android: 'check_circle' }
                  : { ios: 'circle', android: 'radio_button_unchecked' }
              }
              size={18}
              tintColor={item.done ? palette.foreground.success : palette.foreground.weak}
            />
            <Text
              style={[
                styles.body,
                { color: item.done ? palette.foreground.tertiary : palette.foreground.primary },
                item.done && styles.struck,
              ]}>
              {item.title}
            </Text>
          </View>
        ))}
      </View>
      <View style={styles.actions}>
        <Button title="Continue setup" onPress={() => open(left[0].step)} />
        <Button
          title="Hide"
          variant="secondary"
          onPress={() => {
            hide();
            setHidden(true);
          }}
        />
      </View>
    </Card>
  );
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
  count: {
    fontSize: 13,
  },
  items: {
    gap: space.s,
    paddingVertical: space.xs,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.s,
  },
  body: {
    fontSize: 15,
    lineHeight: 21,
  },
  struck: {
    textDecorationLine: 'line-through',
  },
  actions: {
    marginTop: space.s,
    gap: space.s,
  },
});
