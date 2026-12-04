import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as Application from 'expo-application';
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useMemo, useState } from 'react';
import { Alert, AppState, Linking, ScrollView, StyleSheet } from 'react-native';

import { alertsQuery } from '@/alerts/queries';
import { isSharing, setSharing } from '@/analytics/tracker';
import { useOrganization } from '@/organizations/context';
import { projects as projectsOf, type Project } from '@/alerts/timeline';
import { openConsole } from '@/appwrite/client';
import { consoleUrl, privacyPolicy } from '@/appwrite/urls';
import { useSession } from '@/auth/session';
import { Row, Section } from '@/components/section';
import { Toggle } from '@/components/toggle';
import { labels as criticalLabels } from '@/critical/labels';
import { type Critical, getCritical } from '@/critical/permission';
import { projectsQuery } from '@/projects/api';
import { useProjectNames } from '@/projects/use-names';
import { getAccess, getPermission, type Permission, registerDevice } from '@/push/device';
import { snoozeOf } from '@/settings/prefs';
import { open as openSetup } from '@/setup/flow';
import { formatUntil } from '@/settings/snooze';
import { prefsQuery, toggle, usePrefs } from '@/settings/use-prefs';
import { useSnooze } from '@/settings/use-snooze';
import { deviceName, settingsName } from '@/theme/platform';
import { space } from '@/theme/tokens';
import { useLayout } from '@/theme/use-layout';
import { usePalette } from '@/theme/use-palette';
import { productUpdates as loadProductUpdates, setProductUpdates } from '@/updates/push';

const permissionLabels: Record<Permission, string> = {
  granted: 'Allowed',
  denied: 'Off',
  undetermined: 'Not asked',
};

const version =
  Application.nativeBuildVersion === null
    ? (Application.nativeApplicationVersion ?? '')
    : `${Application.nativeApplicationVersion ?? ''} (${Application.nativeBuildVersion})`;

export default function Settings() {
  const palette = usePalette();
  const layout = useLayout();
  const { user, signOut } = useSession();
  const { organizations, organization } = useOrganization();
  const { prefs, update } = usePrefs();
  const client = useQueryClient();
  const productUpdates = useQuery({ queryKey: ['productUpdates'], queryFn: loadProductUpdates });
  const saveUpdates = useMutation({
    mutationFn: setProductUpdates,
    onSuccess: (_, enabled) => client.setQueryData(['productUpdates'], enabled),
    onError: (error) => Alert.alert('Couldn’t save product updates', error.message),
  });
  const { snooze } = useSnooze();
  const [permission, setPermission] = useState<Permission | null>(null);
  const [critical, setCritical] = useState<Critical | null>(null);
  const [sharing, setShared] = useState(isSharing);

  useEffect(() => {
    const check = () => {
      getPermission().then(setPermission);
      getCritical().then(setCritical);
    };
    check();
    // Coming back from the system's settings may have changed the permission.
    const subscription = AppState.addEventListener('change', (state) => state === 'active' && check());
    return () => subscription.remove();
  }, []);

  const alerts = useQuery(alertsQuery(organization?.$id ?? null));
  const loaded = useQuery(prefsQuery);
  const catalog = useQuery(projectsQuery(organization?.$id ?? null));
  // The prefs fill in the toggles and snooze lines, the alerts decide the Projects section and the projects the names
  // in it, and the permission the footer above them, so everything under the first section waits for all four rather
  // than growing as each lands. An idle query has answered, failed for good or has nothing to ask.
  const settled =
    permission !== null &&
    (loaded.data !== undefined || loaded.fetchStatus === 'idle') &&
    (alerts.data !== undefined || alerts.fetchStatus === 'idle') &&
    (catalog.data !== undefined || catalog.fetchStatus === 'idle');
  const names = useProjectNames(organization?.$id ?? null);
  const projects = useMemo<Project[]>(() => projectsOf(alerts.data ?? [], names), [alerts.data, names]);

  // Muted projects stay listed even when they have no recent alerts, so they can be unmuted.
  const listed = useMemo(() => {
    const known = new Set(projects.map((project) => project.id));
    const muted = (prefs?.mutedProjectIds ?? [])
      .filter((id) => !known.has(id))
      .map((id) => ({ id, name: names.get(id) ?? id }));
    return [...projects, ...muted];
  }, [projects, prefs, names]);

  function snoozedLabel(organizationId: string): string | undefined {
    const held = prefs === null ? null : snoozeOf(prefs, organizationId);
    return held === null ? undefined : `Snoozed until ${formatUntil(held.until)}`;
  }

  async function notifications() {
    // Android 13 and later say `denied` until the first ask, so only a refusal that sticks goes to system settings.
    if ((await getAccess()) === 'denied') {
      Linking.openSettings();
      return;
    }
    registerDevice()
      .then(setPermission)
      .catch((error: Error) => Alert.alert('Couldn’t turn on notifications', error.message));
  }

  function confirmSignOut() {
    Alert.alert('Sign out?', `This ${deviceName} stops getting alerts until you sign in again.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign out', style: 'destructive', onPress: leave },
    ]);
  }

  // Signed out here either way; only the server can end the session and stop its alerts.
  async function leave() {
    if (await signOut()) {
      return;
    }
    Alert.alert(
      'Signed out on this device only',
      `Beep couldn’t reach Appwrite, so this ${deviceName} may keep getting alerts. End its session in the Appwrite Console.`,
      [
        { text: 'Not now', style: 'cancel' },
        { text: 'Open Console', onPress: () => void openConsole(`${consoleUrl}/account/sessions`) },
      ],
    );
  }

  // Your Appwrite account is the Console's, so it's deleted there, with everything it owns.
  function confirmDeleteAccount() {
    Alert.alert(
      'Delete your Appwrite account?',
      'This deletes your Appwrite account and everything it owns, not just Beep. You finish it in the Appwrite Console.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Continue',
          style: 'destructive',
          onPress: () => void openConsole(`${consoleUrl}/account`),
        },
      ],
    );
  }

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      style={{ backgroundColor: palette.background.default }}
      contentContainerStyle={[styles.content, layout.reading]}>
      <Section
        title={`This ${deviceName}`}
        footer={
          permission === 'denied'
            ? `Notifications are off for Beep in ${settingsName}, so no alerts reach this ${deviceName}.`
            : 'Alerts come to every device you’re signed in on.'
        }>
        <Row
          title="Notifications"
          value={permission === null ? '' : permissionLabels[permission]}
          onPress={permission === null || permission === 'granted' ? undefined : notifications}
        />
        <Row
          title="Critical alerts"
          value={critical === null ? '' : criticalLabels[critical]}
          onPress={() => router.push('/settings/critical')}
        />
        <Row
          title="Check setup"
          subtitle={`Send a test alert to this ${deviceName}`}
          onPress={permission === 'granted' ? () => openSetup('check') : undefined}
        />
      </Section>

      {settled && (
        <>
          <Section
            title="Notifications"
            footer="These settings belong to your console account and apply on all your devices. Emails are unaffected.">
            <Row
              title="Snooze"
              subtitle="Pause notifications while you handle an incident"
              value={snooze === null ? 'Off' : `Until ${formatUntil(snooze.until)}`}
              onPress={() => router.push('/snooze')}
            />
            <Row
              title="Product updates"
              subtitle="Notify me when Appwrite publishes a changelog entry"
              accessory={
                <Toggle
                  accessibilityLabel="Product updates"
                  disabled={productUpdates.data === undefined || saveUpdates.isPending}
                  value={saveUpdates.isPending ? saveUpdates.variables : (productUpdates.data ?? true)}
                  onValueChange={(enabled) => saveUpdates.mutate(enabled)}
                />
              }
            />
            <Row
              title="Resolved alerts"
              subtitle="Get a notification when an alert stops firing"
              accessory={
                <Toggle
                  disabled={prefs === null}
                  value={prefs?.resolved ?? true}
                  onValueChange={(resolved) => void update((current) => ({ ...current, resolved }))}
                />
              }
            />
          </Section>

          <Section
            title="Organizations"
            footer="Send notifications for these organizations. Muted ones send none, including budget alerts.">
            {organizations.map((entry) => (
              <Row
                key={entry.$id}
                title={entry.name}
                subtitle={snoozedLabel(entry.$id)}
                accessory={
                  <Toggle
                    accessibilityLabel={`Notifications from ${entry.name}`}
                    disabled={prefs === null}
                    value={!(prefs?.mutedOrganizationIds ?? []).includes(entry.$id)}
                    onValueChange={(on) =>
                      void update((current) => ({
                        ...current,
                        mutedOrganizationIds: toggle(current.mutedOrganizationIds, entry.$id, !on),
                      }))
                    }
                  />
                }
              />
            ))}
          </Section>

          {listed.length > 0 && (
            <Section
              title={organization === null ? 'Projects' : `Projects in ${organization.name}`}
              footer="Projects with recent alerts. A muted project sends no notifications.">
              {listed.map((project) => (
                <Row
                  key={project.id}
                  title={project.name}
                  accessory={
                    <Toggle
                      accessibilityLabel={`Notifications from ${project.name}`}
                      disabled={prefs === null}
                      value={!(prefs?.mutedProjectIds ?? []).includes(project.id)}
                      onValueChange={(on) =>
                        void update((current) => ({
                          ...current,
                          mutedProjectIds: toggle(current.mutedProjectIds, project.id, !on),
                        }))
                      }
                    />
                  }
                />
              ))}
            </Section>
          )}

          <Section title="Account">
            <Row title={user?.name || 'Console account'} subtitle={user?.email} />
            <Row title="Sign out" destructive onPress={confirmSignOut} />
            <Row title="Delete account" destructive onPress={confirmDeleteAccount} />
          </Section>

          <Section
            title="Privacy"
            footer={`The screens you open, a few actions and how long Beep is in use, never your projects or their data. This setting stays on this ${deviceName}.`}>
            <Row
              title="Share usage analytics"
              subtitle="Help improve Beep"
              accessory={
                <Toggle
                  value={sharing}
                  onValueChange={(on) => {
                    setSharing(on);
                    setShared(on);
                  }}
                />
              }
            />
            <Row title="Privacy policy" onPress={() => void WebBrowser.openBrowserAsync(privacyPolicy)} />
          </Section>

          <Section title="About">
            <Row title="Version" value={version} />
            <Row title="Font licenses" onPress={() => router.push('/settings/font-licenses')} />
          </Section>
        </>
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
});
