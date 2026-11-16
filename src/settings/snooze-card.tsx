import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { type Alert, projectOf } from '@/alerts/model';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import type { BeepPrefs } from '@/settings/prefs';
import { formatUntil } from '@/settings/snooze';
import { usePrefs } from '@/settings/use-prefs';
import { useSnooze } from '@/settings/use-snooze';
import { space } from '@/theme/tokens';
import { usePalette } from '@/theme/use-palette';

/**
 * When the offer to snooze shows: 5 pushes in 30 minutes. Google's SRE book puts a sustainable on-call load at
 * two incidents per 12-hour shift, and on-call guides call more than five pages a night unsustainable. Five in
 * half an hour is well past both, while two or three often come from one problem the person is already on.
 */
export const burst = { pushes: 5, minutes: 30 };

/** The newest push when "Dismiss" was tapped; the offer comes back only when another one arrives. */
let dismissedAfter: string | null = null;

export type Push = {
  /** The alert and whether it fired or resolved. */
  key: string;
  at: number;
};

/**
 * The pushes the organization's alerts sent the person in the last `burst.minutes`, newest first: each alert's
 * firing and its resolution, leaving out what their prefs mute and what the monitor's cooldown held back.
 */
export function recentPushes(
  alerts: Alert[],
  prefs: BeepPrefs,
  organizationId: string,
  now: number = Date.now(),
): Push[] {
  if (prefs.mutedOrganizationIds.includes(organizationId)) {
    return [];
  }
  const since = now - burst.minutes * 60_000;
  const pushes: Push[] = [];
  for (const alert of alerts) {
    // An alert the cooldown kept quiet announces neither its firing nor its resolution.
    if (alert.notifications < 1 || prefs.mutedProjectIds.includes(projectOf(alert))) {
      continue;
    }
    const started = Date.parse(alert.$createdAt);
    if (started > since) {
      pushes.push({ key: `${alert.$id}:firing`, at: started });
    }
    const resolved = alert.resolvedAt === null ? Number.NaN : Date.parse(alert.resolvedAt);
    if (prefs.resolved && resolved > since) {
      pushes.push({ key: `${alert.$id}:resolved`, at: resolved });
    }
  }
  return pushes.sort((a, b) => b.at - a.at);
}

/**
 * On Home: says when notifications are snoozed and brings them back, or, when pushes come in a burst, offers to
 * snooze them. Shows nothing otherwise.
 */
export function SnoozeCard({ alerts }: { alerts: Alert[] | undefined }) {
  const palette = usePalette();
  const { organization, snooze, resume, ready } = useSnooze();
  const { prefs } = usePrefs();
  const [dismissed, setDismissed] = useState(dismissedAfter);

  if (!ready || prefs === null) {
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

  const recent = recentPushes(alerts ?? [], prefs, organization?.$id ?? '');
  const newest = recent[0]?.key ?? null;
  if (recent.length < burst.pushes || newest === dismissed) {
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
          {recent.length} notifications in {burst.minutes} minutes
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
