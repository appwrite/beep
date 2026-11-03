import { SymbolView } from 'expo-symbols';
import { useEffect, useState } from 'react';
import { Alert, AppState, Linking, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { Row, Section } from '@/components/section';
import { type Critical, getCritical, requestCritical, sendTest } from '@/critical/permission';
import { fonts, pink, radius, space } from '@/theme/tokens';
import { usePalette } from '@/theme/use-palette';

const states: Record<Critical, { label: string; detail: string }> = {
  allowed: {
    label: 'On',
    detail: 'Critical monitors ring this iPhone on silent, in Do Not Disturb and in Sleep.',
  },
  available: {
    label: 'Not set up',
    detail: 'iOS asks once. Allow critical alerts so critical monitors can ring through silent mode and Focus.',
  },
  off: {
    label: 'Off',
    detail: 'Critical alerts are off for Beep. Turn them on in iOS Settings › Notifications › Beep.',
  },
  unavailable: {
    label: 'Not available yet',
    detail:
      'This build can’t ring through silent mode yet. Critical monitors still reach you, as normal pushes that follow your silent switch and Focus.',
  },
};

export default function CriticalSetup() {
  const palette = usePalette();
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
    Alert.alert('Test on its way', 'Lock your iPhone or switch it to silent; the test rings in five seconds.');
  }

  const state = critical === null ? null : states[critical];

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      style={{ backgroundColor: palette.background.default }}
      contentContainerStyle={styles.content}>
      <View style={styles.hero}>
        <View style={[styles.badge, { backgroundColor: palette.background.errorWeak }]}>
          <SymbolView name="bell.badge.waveform.fill" size={34} tintColor={palette.background.error} />
        </View>
        <Text style={[styles.title, { color: palette.foreground.primary }]}>
          Ring for what matters<Text style={{ color: pink[500] }}>_</Text>
        </Text>
        <Text style={[styles.body, { color: palette.foreground.secondary }]}>
          Monitors your team marks critical can ring this iPhone even on silent, in Do Not Disturb and in Sleep. The
          sound plays for up to 30 seconds. Everything else stays a normal push.
        </Text>
      </View>

      <Section title="This iPhone" footer={state?.detail}>
        <Row title="Critical alerts" value={state?.label ?? ''} />
      </Section>

      <Section title="How it works">
        <Row title="1. Mark monitors critical" subtitle="In the console, on a usage monitor or a budget threshold" />
        <Row title="2. Allow critical alerts here" subtitle="iOS asks once, in its own sheet" />
        <Row title="3. Set the volume" subtitle="iOS Settings › Notifications › Beep › Critical Alerts" />
      </Section>

      <View style={styles.actions}>
        {critical === 'available' && (
          <Button title="Allow critical alerts" icon="bell.badge" loading={busy} onPress={allow} />
        )}
        {critical === 'off' && <Button title="Open iOS Settings" icon="gear" onPress={() => Linking.openSettings()} />}
        {critical !== null && critical !== 'available' && (
          <Button
            title="Send a test alert"
            icon="waveform"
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
});
