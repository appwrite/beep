import { useEffect, useState } from 'react';
import { Alert, AppState, Platform } from 'react-native';

import { track } from '@/analytics/tracker';
import { Button } from '@/components/button';
import { type Critical, getCritical, openSettings, requestCritical } from '@/critical/permission';
import { next } from '@/setup/flow';
import { SetupScreen } from '@/setup/screen';
import { deviceName, settingsName, systemName } from '@/theme/platform';

const android = Platform.OS === 'android';

/**
 * Critical alerts, a separate ask once notifications are allowed. iOS asks in its own sheet; Android opens the
 * critical channel's settings for its "Override Do Not Disturb" switch, and carries on once it's on.
 */
export default function SetupCritical() {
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
      const result = await requestCritical();
      setCritical(result);
      if (!android) {
        track('setup_permission', { props: { kind: 'critical', result } });
        await next('critical');
      }
    } catch (error) {
      Alert.alert('Couldn’t ask for critical alerts', error instanceof Error ? error.message : String(error));
    } finally {
      setBusy(false);
    }
  }

  function done() {
    track('setup_permission', { props: { kind: 'critical', result: critical ?? 'available' } });
    void next('critical');
  }

  return (
    <SetupScreen
      icon={{ ios: 'bell.badge.waveform.fill', android: 'crisis_alert' }}
      tone="critical"
      title="Ring for what matters"
      body={
        android
          ? 'Monitors your team sets to Critical ring on silent, at alarm volume, once Beep can send notifications. Turn on “Override Do Not Disturb” for the Critical alerts channel so they ring in Do Not Disturb too.'
          : `Monitors your team sets to Critical can ring this ${deviceName} on silent, in Do Not Disturb and in Sleep. Everything else stays a normal notification. ${systemName} asks once.`
      }
      actions={
        critical === 'allowed' ? (
          <Button title="Continue" onPress={done} />
        ) : critical === 'off' ? (
          // Refused once, the system won't ask again; only its settings turn critical alerts on.
          <>
            <Button title={`Open ${settingsName}`} onPress={() => void openSettings()} />
            <Button title="Not now" variant="secondary" onPress={done} />
          </>
        ) : (
          <>
            <Button
              title={android ? 'Override Do Not Disturb' : 'Allow critical alerts'}
              loading={busy}
              disabled={critical === null}
              onPress={allow}
            />
            <Button title="Not now" variant="secondary" disabled={busy} onPress={done} />
          </>
        )
      }
    />
  );
}
