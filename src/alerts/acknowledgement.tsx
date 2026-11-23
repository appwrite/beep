import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Alert as Dialog, Pressable, StyleSheet, Text, View } from 'react-native';
import { AppwriteException } from 'react-native-appwrite';

import { acknowledgeAlert, getAlert } from '@/alerts/api';
import { formatAcknowledged, formatAgo } from '@/alerts/format';
import { type Alert, isAcknowledgeable, isBudget } from '@/alerts/model';
import { refreshAlerts } from '@/alerts/queries';
import { track } from '@/analytics/tracker';
import { useSession } from '@/auth/session';
import { Button } from '@/components/button';
import { space } from '@/theme/tokens';
import { usePalette } from '@/theme/use-palette';

type Props = {
  alert: Alert;
  organizationId: string;
  /** The alert as it should now show: the guess right away, then what the server says. */
  onChange: (alert: Alert) => void;
  /** What pressing it does beyond telling the team, such as stopping an escalation. */
  note?: string | null;
};

/**
 * Says “someone has this” for the whole organization, or takes it back. The alert keeps firing either way, so this
 * only shows on a firing alert, and only when the server knows about acknowledgements.
 */
export function Acknowledgement({ alert, organizationId, onChange, note }: Props) {
  const palette = usePalette();
  const client = useQueryClient();
  const { user } = useSession();
  const [busy, setBusy] = useState(false);

  if (alert.status !== 'firing' || !isAcknowledgeable(alert)) {
    return null;
  }
  const acknowledged = !!alert.acknowledgedAt;

  async function toggle() {
    const on = !acknowledged;
    const before = alert;
    setBusy(true);
    onChange({
      ...alert,
      acknowledgedAt: on ? new Date().toISOString() : null,
      acknowledgedBy: on ? (user?.$id ?? '') : '',
      acknowledgedByName: on ? (user?.name ?? '') : '',
    });
    try {
      onChange(await acknowledgeAlert(organizationId, alert.$id, on));
      track('alert_acknowledged', { path: '/alerts/:id', props: { acknowledged: String(on) } });
      void refreshAlerts(client, organizationId);
    } catch (caught) {
      onChange(before);
      if (explainAcknowledgement(caught, alert, on)) {
        getAlert(organizationId, alert.$id)
          .then(onChange)
          .catch(() => undefined);
      }
    } finally {
      setBusy(false);
    }
  }

  const explanation = note ? <Text style={[styles.note, { color: palette.foreground.tertiary }]}>{note}</Text> : null;

  if (!acknowledged) {
    return (
      <View style={styles.group}>
        <Button
          title="Acknowledge"
          variant="secondary"
          icon={{ ios: 'checkmark', android: 'check' }}
          disabled={busy}
          onPress={toggle}
        />
        {explanation}
      </View>
    );
  }
  return (
    <View style={styles.group}>
      <View style={styles.row}>
        <Text style={[styles.text, { color: palette.foreground.secondary }]}>
          {formatAcknowledged(alert)} · {formatAgo(alert.acknowledgedAt!)}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Undo the acknowledgement"
          accessibilityState={{ disabled: busy }}
          disabled={busy}
          hitSlop={space.m}
          onPress={toggle}
          style={({ pressed }) => pressed && styles.pressed}>
          <Text style={[styles.undo, { color: palette.foreground.primary }]}>Undo</Text>
        </Pressable>
      </View>
      {explanation}
    </View>
  );
}

/**
 * Tells the person why acknowledging, or undoing it, failed. Returns whether the alert has resolved, so the caller
 * can read it again.
 */
export function explainAcknowledgement(caught: unknown, alert: Alert, on: boolean): boolean {
  if (caught instanceof AppwriteException && caught.type === 'alert_resolved') {
    Dialog.alert('This alert has resolved', 'Only a firing alert can be acknowledged.');
    return true;
  }
  if (caught instanceof AppwriteException && caught.code === 401) {
    Dialog.alert(
      'You can’t acknowledge this alert',
      isBudget(alert)
        ? 'Ask someone who can see the organization’s billing.'
        : 'Ask an owner, developer or editor of the project.',
    );
  } else {
    Dialog.alert(
      on ? 'Couldn’t acknowledge the alert' : 'Couldn’t undo the acknowledgement',
      caught instanceof Error ? caught.message : String(caught),
    );
  }
  return false;
}

const styles = StyleSheet.create({
  group: {
    gap: space.s,
  },
  note: {
    fontSize: 13,
    lineHeight: 18,
    paddingHorizontal: space.xxs,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.m,
    minHeight: 44,
    paddingHorizontal: space.xxs,
  },
  text: {
    flex: 1,
    fontSize: 15,
  },
  undo: {
    fontSize: 15,
    fontWeight: '600',
  },
  pressed: {
    opacity: 0.6,
  },
});
