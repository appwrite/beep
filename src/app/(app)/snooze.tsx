import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { Row, Section } from '@/components/section';
import { useOrganization } from '@/organizations/context';
import { durations, formatUntil } from '@/settings/snooze';
import { useSnooze } from '@/settings/use-snooze';
import { prefsQuery } from '@/settings/use-prefs';
import { deviceName } from '@/theme/platform';
import { space } from '@/theme/tokens';
import { useLayout } from '@/theme/use-layout';
import { usePalette } from '@/theme/use-palette';

/**
 * Holds back alert pushes for a while, for when something is already known to be wrong and every new alert
 * would only ring again. Alerts keep firing and showing in the app, the console and email.
 */
export default function SnoozeSheet() {
  const palette = usePalette();
  const layout = useLayout();
  const { organizations } = useOrganization();
  const { organization, snooze, start, resume, ready } = useSnooze();
  const loaded = useQuery(prefsQuery);
  // Prefs say whether a snooze is on, and its section goes on top, so the sheet waits for them. If they fail to load,
  // it still shows the durations, which stay disabled, under the alert that says so.
  const settled = ready || loaded.fetchStatus === 'idle';
  const [everywhere, setEverywhere] = useState(false);
  const [now] = useState(() => new Date());
  const name = organization?.name ?? 'This organization';

  const check = (on: boolean) =>
    on ? (
      <SymbolView name={{ ios: 'checkmark', android: 'check' }} size={22} tintColor={palette.foreground.accent} />
    ) : (
      <View style={styles.mark} />
    );

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      style={{ backgroundColor: palette.background.default }}
      contentContainerStyle={[styles.content, layout.reading]}>
      {settled && snooze !== null && (
        <Section
          title="Snoozed"
          footer={snooze.everywhere ? 'Resuming brings back notifications from every organization.' : undefined}>
          <Row title={`Until ${formatUntil(snooze.until)}`} subtitle={snooze.everywhere ? 'All organizations' : name} />
          <Row
            title="Resume notifications"
            onPress={() => {
              resume();
              router.back();
            }}
          />
        </Section>
      )}

      {settled && organizations.length > 1 && (
        <Section title="Snooze">
          <Row
            title={name}
            selected={!everywhere}
            accessory={check(!everywhere)}
            onPress={() => setEverywhere(false)}
          />
          <Row
            title="All organizations"
            selected={everywhere}
            accessory={check(everywhere)}
            onPress={() => setEverywhere(true)}
          />
        </Section>
      )}

      {settled && (
        <Section
          title={organizations.length > 1 ? 'For' : `Snooze ${name} for`}
          footer={`No notifications from ${everywhere ? 'any organization' : name} until then, critical alerts included, on all your devices. Alerts still fire and show here, in the console and in email. This ${deviceName} tells you when the snooze ends.`}>
          {durations.map((duration) => (
            <Row
              key={duration.minutes}
              title={duration.label}
              value={`until ${formatUntil(new Date(now.getTime() + duration.minutes * 60_000), now)}`}
              onPress={
                ready
                  ? () => {
                      start(everywhere, duration.minutes);
                      router.back();
                    }
                  : undefined
              }
            />
          ))}
        </Section>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: space.l,
    gap: space.xxl,
    paddingBottom: space.xxl * 2,
  },
  mark: {
    width: 22,
    alignItems: 'center',
  },
});
