import { useState } from 'react';
import { Alert, Linking, Platform } from 'react-native';

import { track } from '@/analytics/tracker';
import { Button } from '@/components/button';
import { Row, Section } from '@/components/section';
import { getCritical } from '@/critical/permission';
import { checkDevice } from '@/setup/check';
import { next } from '@/setup/flow';
import { SetupScreen } from '@/setup/screen';
import { markChecked } from '@/setup/state';
import { deviceName, settingsName } from '@/theme/platform';
import type { Delivery } from '@/updates/push';

const android = Platform.OS === 'android';

type Stage = 'ready' | 'sending' | Delivery | 'missing';

/** Where a notification that didn't show usually went, each with the system screen that fixes it. */
const causes = android
  ? [
      {
        title: 'Notifications for Beep',
        subtitle: 'The Alerts channel may be silenced or off',
        open: () => Linking.openSettings(),
      },
      {
        title: 'Battery optimization',
        subtitle: 'A restricted app can get its notifications late',
        open: () => Linking.sendIntent('android.settings.IGNORE_BATTERY_OPTIMIZATION_SETTINGS'),
      },
      {
        title: 'Do Not Disturb',
        subtitle: 'Only critical alerts that may override it ring through',
        open: () => Linking.sendIntent('android.settings.ZEN_MODE_SETTINGS'),
      },
    ]
  : [
      {
        title: 'Notifications for Beep',
        subtitle: 'Banners off, Deliver Quietly or a Scheduled Summary hide alerts',
        open: () => Linking.openSettings(),
      },
      { title: 'A Focus is on', subtitle: 'Turn it off in Control Center, or allow Beep in it' },
    ];

/**
 * Proves alerts reach this device: a real push through APNs or FCM, five seconds after the tap so there's time to lock
 * the phone. The person says whether it arrived; if not, the usual causes, each opening its system screen.
 */
export default function SetupCheck() {
  const [stage, setStage] = useState<Stage>('ready');

  async function send() {
    setStage('sending');
    try {
      const delivery = await checkDevice((await getCritical()) === 'allowed');
      track('setup_check', { props: { delivery } });
      setStage(delivery);
    } catch (error) {
      setStage('ready');
      Alert.alert('Couldn’t send the test', error instanceof Error ? error.message : String(error));
    }
  }

  function arrived(yes: boolean) {
    track('setup_check', { props: { arrived: String(yes) } });
    if (yes) {
      markChecked();
      void next('check');
    } else {
      setStage('missing');
    }
  }

  const skip = <Button title="Skip for now" variant="secondary" onPress={() => void next('check')} />;

  if (stage === 'delivered' || stage === 'pending') {
    return (
      <SetupScreen
        icon={{ ios: 'bell.and.waves.left.and.right', android: 'notifications_active' }}
        tone="success"
        title="Did it arrive?"
        body={
          stage === 'delivered'
            ? `${android ? 'Google' : 'Apple'} took the test for this ${deviceName}. It says “Beep is set up”. Did you see and hear it?`
            : `The test is on its way, but ${android ? 'Google' : 'Apple'} hasn’t confirmed it yet. It says “Beep is set up”; give it a minute before sending another.`
        }
        actions={
          <>
            <Button title="Yes, it arrived" onPress={() => arrived(true)} />
            <Button title="No, it didn’t" variant="secondary" onPress={() => arrived(false)} />
          </>
        }
      />
    );
  }

  if (stage === 'rejected' || stage === 'missing') {
    return (
      <SetupScreen
        icon={{ ios: 'exclamationmark.triangle', android: 'warning' }}
        tone="critical"
        title={stage === 'rejected' ? `It didn’t reach this ${deviceName}` : 'Didn’t see it?'}
        body={
          stage === 'rejected'
            ? `${android ? 'Google' : 'Apple'} turned the notification away for this ${deviceName}. Beep has registered it again; send another test. If it keeps failing, reinstall Beep.`
            : `The notification was sent. These usually keep it from showing on this ${deviceName}:`
        }
        actions={
          <>
            <Button title="Send another test" onPress={send} />
            {skip}
          </>
        }>
        {stage === 'missing' && (
          <Section footer={`Each opens the right place in ${settingsName}.`}>
            {causes.map((cause) => (
              <Row
                key={cause.title}
                title={cause.title}
                subtitle={cause.subtitle}
                onPress={cause.open === undefined ? undefined : () => void cause.open()}
              />
            ))}
          </Section>
        )}
      </SetupScreen>
    );
  }

  return (
    <SetupScreen
      icon={{ ios: 'bell.and.waves.left.and.right', android: 'notifications_active' }}
      tone="success"
      title="Send a test"
      body={`Tap the button, then lock this ${deviceName} or switch it to silent. A test alert arrives in about five seconds, the way a real one would.`}
      actions={
        <>
          <Button
            title={stage === 'sending' ? 'Arriving in a few seconds…' : 'Send a test alert'}
            loading={stage === 'sending'}
            onPress={send}
          />
          {skip}
        </>
      }
    />
  );
}
