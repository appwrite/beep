import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import type { Alert } from '@/alerts/model';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { formatUntil } from '@/settings/snooze';
import { useSnooze } from '@/settings/use-snooze';
import { space } from '@/theme/tokens';
import { usePalette } from '@/theme/use-palette';

/** Alerts that started this close together look like one incident, each one ringing again. */
const burst = { count: 2, minutes: 30 };

/** The newest alert when "Dismiss" was tapped; the offer comes back only when another one fires. */
let dismissedAfter: string | null = null;

/** Alerts that started firing in the last `burst.minutes`, each of which pushed. */
export function recentAlerts(alerts: Alert[], now: number = Date.now()): Alert[] {
  return alerts
    .filter((alert) => now - Date.parse(alert.$createdAt) < burst.minutes * 60_000)
    .sort((a, b) => Date.parse(b.$createdAt) - Date.parse(a.$createdAt));
}

/**
 * On Home: says when notifications are snoozed and brings them back, or, when alerts come in a burst, offers to
 * snooze them. Shows nothing otherwise.
 */
export function SnoozeCard({ alerts }: { alerts: Alert[] | undefined }) {
  const palette = usePalette();
  const { organization, snooze, resume, ready } = useSnooze();
  const [dismissed, setDismissed] = useState(dismissedAfter);

  if (!ready) {
    return null;
  }

  if (snooze !== null) {
    return (
      <Card style={styles.card}>
        <View style={styles.heading}>
          <SymbolView
            name={{ ios: 'moon.zzz.fill', android: 'snooze' }}
            size={20}
            tintColor={palette.foreground.accent}
          />
          <View style={styles.text}>
            <Text accessibilityRole="header" style={[styles.title, { color: palette.foreground.primary }]}>
              Notifications snoozed
            </Text>
            <Text style={[styles.body, { color: palette.foreground.secondary }]}>
              Until {formatUntil(snooze.until)} · {snooze.everywhere ? 'All organizations' : organization?.name}
            </Text>
          </View>
        </View>
        <View style={styles.actions}>
          <Button title="Resume" variant="secondary" onPress={resume} />
        </View>
      </Card>
    );
  }

  const recent = recentAlerts(alerts ?? []);
  const newest = recent[0]?.$id ?? null;
  if (recent.length < burst.count || newest === dismissed) {
    return null;
  }

  return (
    <Card style={styles.card}>
      <View style={styles.heading}>
        <SymbolView
          name={{ ios: 'bell.badge.waveform.fill', android: 'notifications_active' }}
          size={20}
          tintColor={palette.foreground.accent}
        />
        <Text accessibilityRole="header" style={[styles.title, { color: palette.foreground.primary }]}>
          {recent.length} alerts in {burst.minutes} minutes
        </Text>
      </View>
      <Text style={[styles.body, { color: palette.foreground.secondary }]}>
        Snooze notifications while you look into it. Alerts keep showing here and in the console.
      </Text>
      <View style={styles.actions}>
        <Button title="Snooze notifications" onPress={() => router.push('/snooze')} />
        <Button
          title="Dismiss"
          variant="secondary"
          onPress={() => {
            dismissedAfter = newest;
            setDismissed(newest);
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
  text: {
    flex: 1,
    gap: space.xxs,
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
