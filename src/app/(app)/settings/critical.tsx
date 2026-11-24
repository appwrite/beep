import { SymbolView } from 'expo-symbols';
import { useEffect, useState } from 'react';
import { Alert, AppState, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { Row, Section } from '@/components/section';
import { labels } from '@/critical/labels';
import { type Critical, getCritical, openSettings, requestCritical, sendTest } from '@/critical/permission';
import { deviceName, settingsName, systemName } from '@/theme/platform';
import { fonts, pink, radius, space } from '@/theme/tokens';
import { useLayout } from '@/theme/use-layout';
import { usePalette } from '@/theme/use-palette';

const android = Platform.OS === 'android';

const details: Record<Critical, string> = {
  allowed: android
    ? 'Critical monitors ring this phone like an alarm, on silent and in Do Not Disturb.'
    : `Critical monitors ring this ${deviceName} on silent, in Do Not Disturb and in Sleep.`,
  available: android
    ? 'Critical monitors ring on silent once Beep can send notifications. Turn on “Override Do Not Disturb” for the Critical alerts channel so they ring in Do Not Disturb too.'
    : `${systemName} asks once. Allow critical alerts so critical monitors can ring through silent mode and Focus.`,
  off: android
    ? 'Notifications or the Critical alerts channel are off for Beep. Turn them on in Android Settings.'
    : `Critical alerts are off for Beep. Turn them on in ${settingsName} › Notifications › Beep.`,
  unavailable:
    'This build can’t ring through silent mode yet. Critical monitors still reach you, as normal notifications that follow your silent switch and Focus.',
};

const steps = android
  ? [
      { title: '2. Let them override Do Not Disturb', subtitle: 'Android asks you to switch it on for the channel' },
      { title: '3. Set the volume', subtitle: 'They ring at your alarm volume' },
    ]
  : [
      { title: '2. Allow critical alerts here', subtitle: `${systemName} asks once, in its own sheet` },
      { title: '3. Set the volume', subtitle: `${settingsName} › Notifications › Beep › Critical Alerts` },
    ];

export default function CriticalSetup() {
  const palette = usePalette();
  const layout = useLayout();
  const [critical, setCritical] = useState<Critical | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const check = () => getCritical().then(setCritical);
    check();
    const subscription = AppState.addEventListener('change', (state) => state === 'active' && check());
    return () => subscription.remove();
  }, []);

  async function allow() {
    setBusy(true);
    try {
      setCritical(await requestCritical());
    } catch (error) {
      Alert.alert('Couldn’t ask for critical alerts', error instanceof Error ? error.message : String(error));
    } finally {
      setBusy(false);
    }
  }

  async function test() {
    await sendTest();
    Alert.alert('Test on its way', `Lock this ${deviceName} or switch it to silent; the test rings in five seconds.`);
  }

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      style={{ backgroundColor: palette.background.default }}
      contentContainerStyle={[styles.content, layout.reading]}>
      <View style={styles.hero}>
        <View style={[styles.badge, { backgroundColor: palette.background.errorWeak }]}>
          <SymbolView
            name={{ ios: 'bell.badge.waveform.fill', android: 'crisis_alert' }}
            size={34}
            tintColor={palette.background.error}
          />
        </View>
        <Text style={[styles.title, { color: palette.foreground.primary }]}>
          Ring for what matters<Text style={{ color: pink[500] }}>_</Text>
        </Text>
        <Text style={[styles.body, { color: palette.foreground.secondary }]}>
          {android
            ? 'Monitors your team sets to Critical ring this phone like an alarm, even on silent and in Do Not Disturb. Everything else stays a normal notification.'
            : `Monitors your team sets to Critical can ring this ${deviceName} even on silent, in Do Not Disturb and in Sleep. The sound plays for up to 30 seconds. Everything else stays a normal notification.`}
        </Text>
      </View>

      {critical !== null && (
        <Section title={`This ${deviceName}`} footer={details[critical]}>
          <Row title="Critical alerts" value={labels[critical]} />
        </Section>
      )}

      {critical !== null && (
        <Section title="How it works">
          <Row
            title="1. Set monitors to Critical"
            subtitle="In the console, as a usage monitor's severity or on a budget threshold"
          />
          {steps.map((step) => (
            <Row key={step.title} title={step.title} subtitle={step.subtitle} />
          ))}
        </Section>
      )}

      <View style={styles.actions}>
        {critical === 'available' && android && (
          <Text style={[styles.hint, { color: palette.foreground.tertiary }]}>
            Android opens the channel’s settings. Scroll down to “Override Do Not Disturb” and switch it on.
          </Text>
        )}
        {critical === 'available' && (
          <Button
            title={android ? 'Override Do Not Disturb' : 'Allow critical alerts'}
            icon={{ ios: 'bell.badge', android: 'notifications_active' }}
            loading={busy}
            onPress={allow}
          />
        )}
        {critical === 'off' && (
          <Button title={`Open ${settingsName}`} icon={{ ios: 'gear', android: 'settings' }} onPress={openSettings} />
        )}
        {critical !== null && (android ? critical !== 'off' : critical !== 'available') && (
          <Button
            title="Send a test alert"
            icon={{ ios: 'waveform', android: 'graphic_eq' }}
            variant={critical === 'allowed' ? 'primary' : 'secondary'}
            onPress={test}
          />
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: space.l,
    gap: space.xxl,
    paddingBottom: space.xxl * 2,
  },
  hero: {
    alignItems: 'center',
    gap: space.m,
    paddingTop: space.l,
    paddingHorizontal: space.s,
  },
  badge: {
    width: 72,
    height: 72,
    borderRadius: radius.xl,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontFamily: fonts.brand,
    fontWeight: '500',
    fontSize: 28,
    letterSpacing: -0.4,
    textAlign: 'center',
  },
  body: {
    fontSize: 16,
    lineHeight: 23,
    textAlign: 'center',
  },
  actions: {
    gap: space.m,
  },
  hint: {
    fontSize: 13,
    lineHeight: 18,
    textAlign: 'center',
  },
});
