import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert } from 'react-native';

import { Button } from '@/components/button';
import { Row, Section } from '@/components/section';
import { Toggle } from '@/components/toggle';
import { usePrefs } from '@/settings/use-prefs';
import { next } from '@/setup/flow';
import { SetupScreen } from '@/setup/screen';
import { productUpdates, setProductUpdates } from '@/updates/push';

/** What reaches you: firing alerts always, resolved alerts and product updates as the person chooses. Both start on. */
export default function SetupAlerts() {
  const { prefs, update } = usePrefs();
  const client = useQueryClient();
  const updates = useQuery({ queryKey: ['productUpdates'], queryFn: productUpdates });
  const saveUpdates = useMutation({
    mutationFn: setProductUpdates,
    onSuccess: (_, enabled) => client.setQueryData(['productUpdates'], enabled),
    onError: (error) => Alert.alert('Couldn’t save product updates', error.message),
  });

  return (
    <SetupScreen
      title="What reaches you"
      body="Pick what Beep sends you. Emails from the console stay as they are."
      actions={<Button title="Continue" onPress={() => void next('alerts')} />}>
      <Section footer="These follow your account to every device, and stay in Settings › Notifications.">
        <Row title="Firing alerts" subtitle="A monitor crosses its threshold or a check fails" value="Always on" />
        <Row
          title="Resolved alerts"
          subtitle="When an alert stops firing"
          accessory={
            <Toggle
              accessibilityLabel="Resolved alerts"
              disabled={prefs === null}
              value={prefs?.resolved ?? true}
              onValueChange={(resolved) => void update((current) => ({ ...current, resolved }))}
            />
          }
        />
        <Row
          title="Product updates"
          subtitle="When Appwrite publishes a changelog entry"
          accessory={
            <Toggle
              accessibilityLabel="Product updates"
              disabled={updates.data === undefined || saveUpdates.isPending}
              value={saveUpdates.isPending ? saveUpdates.variables : (updates.data ?? true)}
              onValueChange={(enabled) => saveUpdates.mutate(enabled)}
            />
          }
        />
      </Section>
    </SetupScreen>
  );
}
