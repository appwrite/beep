import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';

import { ActivityCard } from '@/alerts/activity-card';
import { AlertRow } from '@/alerts/alert-row';
import { alertsQuery, monitorsQuery } from '@/alerts/queries';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Heading, Label } from '@/components/label';
import { Offline } from '@/components/offline';
import { Row, Section } from '@/components/section';
import { isAcknowledged, isUnhandled, projectOf } from '@/alerts/model';
import { severityOf } from '@/alerts/severity';
import { openConsole } from '@/appwrite/client';
import { consoleUrl, statusPage } from '@/appwrite/urls';
import { useSession } from '@/auth/session';
import { useOrganization } from '@/organizations/context';
import { OrganizationPicker, ScreenToolbar } from '@/organizations/header';
import { projectsQuery } from '@/projects/api';
import { ProjectCard, ProjectLine, ProjectRow } from '@/projects/project-row';
import { SnoozeCard } from '@/settings/snooze-card';
import { prefsQuery } from '@/settings/use-prefs';
import { SetupCard } from '@/setup/setup-card';
import { statusLabel, statusQuery } from '@/status/api';
import { StoreUpdateCard } from '@/store-update/store-update-card';
import { fonts, space } from '@/theme/tokens';
import { useLayout } from '@/theme/use-layout';
import { usePalette } from '@/theme/use-palette';
import { updatesQuery } from '@/updates/api';
import { useUnread } from '@/updates/seen';
import { UpdatePlaceholder, UpdateRow } from '@/updates/update-row';

/** Home holds the space of what's still loading, so nothing already on screen moves when it arrives. */
const projectSlots = ['first', 'second', 'third'];

/** Is anything wrong, how often things go wrong, which projects to look at, and what's new: in that order. */
export default function Home() {
  const palette = usePalette();
  const layout = useLayout();
  const client = useQueryClient();
  const { organization, loaded, error: organizationError } = useOrganization();
  const organizationId = organization?.$id ?? null;

  const alerts = useQuery(alertsQuery(organizationId));
  const monitors = useQuery(monitorsQuery(organizationId));
  const status = useQuery(statusQuery);
  const projects = useQuery(projectsQuery(organizationId));
  const updates = useQuery(updatesQuery);
  const prefs = useQuery(prefsQuery);
  const { isUnread } = useUnread();

  const session = useSession();
  // Saved alerts that couldn't be refreshed are as old as their last fetch.
  const offline = session.offline || (alerts.isError && alerts.data !== undefined);

  const [refreshing, setRefreshing] = useState(false);
  async function refresh() {
    setRefreshing(true);
    await Promise.all([session.offline && session.refresh(), client.refetchQueries({ type: 'active' })]);
    setRefreshing(false);
  }

  // Acknowledged alerts still fire, but someone has them, so they leave the count, the list and the project pills.
  const firing = (alerts.data ?? []).filter(isUnhandled);
  const acknowledged = (alerts.data ?? []).filter(isAcknowledged).length;
  // The two levels that need someone now; warnings and info show in the list, not the headline.
  const critical = firing.filter((alert) => severityOf(alert) === 'critical').length;
  const errors = firing.filter((alert) => severityOf(alert) === 'error').length;
  const detail = [
    critical > 0 && `${critical} critical`,
    errors > 0 && `${errors} ${errors === 1 ? 'error' : 'errors'}`,
    firing.length > 0 && acknowledged > 0 && `${acknowledged} acknowledged`,
  ]
    .filter(Boolean)
    .join(' · ');
  // Nothing has fired either way; only the monitors tell whether anything is watching.
  const unset = firing.length === 0 && acknowledged === 0 && monitors.data?.length === 0;
  const quiet = unset ? 'No monitors' : acknowledged > 0 ? `${acknowledged} acknowledged` : 'All clear';
  // Without alerts to count, nothing can be called clear: the card says they're loading, or that they failed to.
  const pending = alerts.data === undefined;
  const failed = 'Couldn’t load alerts. Pull to retry.';
  const note = alerts.isError ? failed : 'Loading alerts…';
  const incident = status.data?.incidents[0];
  // The snooze card shows from the alerts and prefs, above everything else, so what's under it waits for both rather
  // than drawing and then being pushed down when the card turns up.
  const decided = (alerts.data !== undefined || alerts.isError) && (prefs.data !== undefined || prefs.isError);

  const firingIn = (projectId: string) => firing.filter((alert) => projectOf(alert) === projectId).length;
  // Firing projects first, then the Projects tab's own order, so Home and the tab agree.
  const featured = [...(projects.data ?? [])].sort((a, b) => firingIn(b.id) - firingIn(a.id)).slice(0, 3);
  const projectsLoading = projects.data === undefined && !projects.isError;
  const updatesLoading = updates.data === undefined && !updates.isError;
  const seeAll = { title: 'See all', onPress: () => router.navigate('/projects') };
  // Monitors are set per project; without a project, the organization's page is the way in.
  const setUp = () =>
    openConsole(
      featured[0] === undefined
        ? `${consoleUrl}/organization-${organizationId ?? ''}`
        : `${consoleUrl}/projects/${encodeURIComponent(featured[0].id)}/usage/monitors`,
    );

  const activitySection = (
    <View style={styles.block}>
      <Heading>Activity</Heading>
      <ActivityCard organizationId={organizationId} monitors={monitors.data} onSetUp={setUp} />
    </View>
  );

  // A list that failed never loads, so its error stands in for the skeletons rather than leaving them up.
  if (organization === null && (loaded || organizationError !== null)) {
    return (
      <View style={[styles.center, { backgroundColor: palette.background.default }]}>
        <ScreenToolbar organizations={false} />
        <Text style={[styles.empty, { color: palette.foreground.tertiary }]}>
          {organizationError?.message ?? 'This account has no organizations yet. Create one in the console.'}
        </Text>
        {organizationError !== null && (
          <Button title="Try again" variant="secondary" loading={refreshing} onPress={refresh} />
        )}
      </View>
    );
  }

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      style={{ backgroundColor: palette.background.default }}
      contentContainerStyle={[styles.content, layout.dashboard]}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}>
      <ScreenToolbar />
      <OrganizationPicker />
      {offline && <Offline since={alerts.dataUpdatedAt} />}

      <View style={layout.wide ? styles.row : styles.stack}>
        <Card
          style={layout.wide && styles.side}
          label={
            pending
              ? `Alerts: ${note}`
              : firing.length === 0
                ? quiet
                : `${firing.length} firing${detail === '' ? '' : `, ${detail}`}`
          }
          onPress={() => router.navigate('/alerts')}>
          <Label>Alerts</Label>
          <View style={styles.health}>
            <SymbolView
              name={
                pending
                  ? alerts.isError
                    ? { ios: 'exclamationmark.triangle', android: 'warning' }
                    : { ios: 'circle', android: 'radio_button_unchecked' }
                  : unset
                    ? { ios: 'bell.slash', android: 'notifications_off' }
                    : firing.length === 0
                      ? { ios: 'checkmark.circle.fill', android: 'check_circle' }
                      : { ios: 'exclamationmark.triangle.fill', android: 'warning' }
              }
              size={24}
              tintColor={
                pending || unset || offline || (firing.length === 0 && acknowledged > 0)
                  ? palette.foreground.tertiary
                  : firing.length === 0
                    ? palette.foreground.success
                    : palette.foreground.error
              }
            />
            <Text style={[styles.healthTitle, { color: palette.foreground.primary }]}>
              {alerts.data === undefined || (firing.length === 0 && monitors.isLoading)
                ? ' '
                : firing.length === 0
                  ? quiet
                  : `${firing.length} firing`}
            </Text>
          </View>
          {/* Under the count rather than beside it, so it has the card's width; past that it wraps rather than hiding a level.
              Kept a line tall when there's nothing to add, as "Loading alerts…" was, so the card keeps its height. */}
          <Text style={[styles.healthDetail, { color: palette.foreground.secondary }]}>
            {pending ? note : detail === '' ? ' ' : detail}
          </Text>
        </Card>

        <Card
          label={`Appwrite Cloud: ${incident?.title ?? statusLabel(status.data)}`}
          onPress={() => WebBrowser.openBrowserAsync(statusPage)}
          style={[styles.status, layout.wide && styles.side]}>
          <View
            style={[
              styles.dot,
              {
                backgroundColor:
                  status.data?.state === 'operational' && incident === undefined
                    ? palette.foreground.success
                    : palette.foreground.warning,
              },
            ]}
          />
          <Text style={[styles.statusText, { color: palette.foreground.secondary }]} numberOfLines={1}>
            Appwrite Cloud · {incident?.title ?? statusLabel(status.data)}
          </Text>
        </Card>
      </View>

      {decided && <SnoozeCard alerts={alerts.data} />}
      {decided && <SetupCard />}
      {decided && <StoreUpdateCard />}

      {!decided ? null : layout.wide ? (
        // Two columns that each flow on their own, so a long list on one side leaves no gap on the other.
        <View style={styles.row}>
          <View style={styles.main}>
            {activitySection}
            <View style={styles.block}>
              <Heading action={seeAll}>Projects</Heading>
              {projectsLoading && projectSlots.map((slot) => <ProjectCard key={slot} name=" " detail=" " loading />)}
              {featured.map((project) => (
                <ProjectRow key={project.id} project={project} firing={firingIn(project.id)} />
              ))}
            </View>
          </View>
          <View style={styles.side}>
            <View style={styles.block}>
              <Heading>Firing now</Heading>
              {firing.length === 0 ? (
                <Card>
                  <Text style={[styles.note, { color: palette.foreground.secondary }]}>
                    {pending ? note : alerts.isError ? failed : 'Nothing is firing.'}
                  </Text>
                </Card>
              ) : (
                firing.slice(0, 3).map((alert) => (
                  <AlertRow
                    key={alert.$id}
                    alert={alert}
                    inset={false}
                    onPress={() =>
                      // With the anchor, the Alerts tab keeps its list under the alert: Back and the tab lead to it.
                      router.navigate(
                        { pathname: '/alerts/[id]', params: { id: alert.$id, organizationId: organizationId ?? '' } },
                        { withAnchor: true },
                      )
                    }
                  />
                ))
              )}
            </View>
            <View style={styles.block}>
              <Heading>Latest from Appwrite</Heading>
              {updatesLoading && projectSlots.slice(0, 2).map((slot) => <UpdatePlaceholder key={slot} />)}
              {(updates.data ?? []).slice(0, 2).map((update) => (
                <UpdateRow key={update.slug} update={update} unread={isUnread(update)} />
              ))}
            </View>
          </View>
        </View>
      ) : (
        <>
          {activitySection}
          {(projectsLoading || featured.length > 0) && (
            <View style={styles.block}>
              <Heading action={seeAll}>Projects</Heading>
              <Section>
                {projectsLoading && projectSlots.map((slot) => <Row key={slot} title=" " subtitle=" " />)}
                {featured.map((project) => (
                  <ProjectLine key={project.id} project={project} firing={firingIn(project.id)} />
                ))}
              </Section>
            </View>
          )}

          {(updatesLoading || updates.data?.[0] !== undefined) && (
            <View style={styles.block}>
              <Heading>Latest from Appwrite</Heading>
              {updates.data?.[0] === undefined ? (
                <UpdatePlaceholder />
              ) : (
                <UpdateRow update={updates.data[0]} unread={isUnread(updates.data[0])} />
              )}
            </View>
          )}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.l,
    padding: space.xxl,
  },
  empty: {
    textAlign: 'center',
    fontSize: 15,
  },
  content: {
    padding: space.l,
    gap: space.m,
    paddingBottom: space.xxl,
  },
  health: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.s,
    marginTop: space.xxs,
  },
  healthTitle: {
    fontFamily: fonts.brand,
    fontWeight: '500',
    fontSize: 28,
    letterSpacing: -0.6,
  },
  healthDetail: {
    fontSize: 15,
  },
  status: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.s,
    paddingVertical: space.m,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  statusText: {
    flex: 1,
    fontSize: 14,
  },
  block: {
    gap: space.m,
    marginTop: space.m,
  },
  row: {
    flexDirection: 'row',
    gap: space.m,
  },
  stack: {
    gap: space.m,
  },
  side: {
    flex: 1,
    flexBasis: 0,
  },
  main: {
    flex: 2,
    flexBasis: 0,
  },
  note: {
    fontSize: 13,
    paddingHorizontal: space.l,
  },
});
