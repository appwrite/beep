import { useQueries } from '@tanstack/react-query';
import { SymbolView } from 'expo-symbols';
import { Fragment, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { alertsQuery } from '@/alerts/queries';
import { projectOf } from '@/alerts/model';
import { openConsole } from '@/appwrite/client';
import { consoleUrl } from '@/appwrite/urls';
import { Button } from '@/components/button';
import { Toggle } from '@/components/toggle';
import { useOrganization } from '@/organizations/context';
import { projectsQuery, regionName } from '@/projects/api';
import { rebase, toggle, usePrefs } from '@/settings/use-prefs';
import { next } from '@/setup/flow';
import { SetupScreen } from '@/setup/screen';
import { radius, space } from '@/theme/tokens';
import { usePalette } from '@/theme/use-palette';

/**
 * Setup's first step: every organization and project, all watched, with what's firing in each now. Unticking one
 * mutes it in `prefs.beep`, as Settings does; new ones are watched without asking, because mutes are a list of
 * exceptions.
 */
export function Watch() {
  const palette = usePalette();
  const { organizations, loaded } = useOrganization();
  const { prefs, update } = usePrefs();
  const projects = useQueries({ queries: organizations.map((entry) => projectsQuery(entry.$id)) });
  const alerts = useQueries({ queries: organizations.map((entry) => alertsQuery(entry.$id)) });
  // Changes made on this screen; until then it shows what the account already has.
  const [organizationEdits, setOrganizationEdits] = useState<string[] | null>(null);
  const [projectEdits, setProjectEdits] = useState<string[] | null>(null);
  const mutedOrganizations = organizationEdits ?? prefs?.mutedOrganizationIds ?? null;
  const mutedProjects = projectEdits ?? prefs?.mutedProjectIds ?? [];
  const [open, setOpen] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const single = organizations.length === 1;

  const firing = useMemo(() => {
    const ids = new Set<string>();
    for (const query of alerts) {
      for (const alert of query.data ?? []) {
        if (alert.status === 'firing') {
          ids.add(projectOf(alert));
        }
      }
    }
    return ids;
  }, [alerts]);

  async function save() {
    setSaving(true);
    const saved = await update((current) => ({
      ...current,
      mutedOrganizationIds:
        organizationEdits === null
          ? current.mutedOrganizationIds
          : rebase(current.mutedOrganizationIds, prefs?.mutedOrganizationIds ?? [], organizationEdits),
      mutedProjectIds:
        projectEdits === null
          ? current.mutedProjectIds
          : rebase(current.mutedProjectIds, prefs?.mutedProjectIds ?? [], projectEdits),
    }));
    setSaving(false);
    if (saved) {
      await next('watch');
    }
  }

  // A new account usually has an organization already, just no projects in it yet: nothing to choose from.
  const empty = loaded && projects.every((query) => query.data !== undefined && query.data.length === 0);
  if (empty) {
    return (
      <SetupScreen
        icon={{ ios: 'shippingbox', android: 'deployed_code' }}
        title="Nothing to watch yet"
        body="Beep’s alerts come from monitors on your Appwrite Cloud projects. Create a project in the console and its alerts show up here, already watched."
        actions={
          <>
            <Button title="Open the console" variant="secondary" onPress={() => void openConsole(consoleUrl)} />
            <Button title="Continue" loading={saving} disabled={prefs === null} onPress={save} />
          </>
        }
      />
    );
  }

  // The rows, their Firing badges and the line naming a single organization all come from these, so the screen shows
  // a spinner until every one has answered rather than drawing an empty card and growing it as each lands.
  const settled = (query: { data: unknown; fetchStatus: string }) =>
    query.data !== undefined || query.fetchStatus === 'idle';
  const ready = loaded && mutedOrganizations !== null && projects.every(settled) && alerts.every(settled);
  const watched = (projectId: string) => !mutedProjects.includes(projectId);

  function projectRows(index: number, nested: boolean) {
    return (projects[index]?.data ?? []).map((project) => (
      <View
        key={project.id}
        style={[styles.row, nested && { backgroundColor: palette.surface.nested }, nested && styles.nested]}>
        <View style={styles.text}>
          <Text style={[styles.project, { color: palette.foreground.primary }]} numberOfLines={1}>
            {project.name}
          </Text>
          <Text style={[styles.detail, { color: palette.foreground.tertiary }]}>{regionName(project.region)}</Text>
        </View>
        {firing.has(project.id) && <Firing />}
        <Toggle
          accessibilityLabel={`Watch ${project.name}`}
          value={watched(project.id)}
          onValueChange={(on) => setProjectEdits(toggle(mutedProjects, project.id, !on))}
        />
      </View>
    ));
  }

  return (
    <SetupScreen
      title="Choose what you watch"
      body={
        ready
          ? `${single ? `Projects in ${organizations[0].name}. ` : ''}Beep notifies you when a monitor fires in these. Your choice applies on all your devices.`
          : ' '
      }
      actions={<Button title="Continue" loading={saving} disabled={!ready} onPress={save} />}>
      {!ready ? (
        <ActivityIndicator style={styles.loading} />
      ) : (
        <View style={[styles.card, { backgroundColor: palette.surface.card, borderColor: palette.surface.edge }]}>
          {single
            ? projectRows(0, false)
            : organizations.map((entry, index) => {
                const on = !mutedOrganizations.includes(entry.$id);
                const expanded = on && open === entry.$id;
                const count = (projects[index]?.data ?? []).filter((project) => firing.has(project.id)).length;
                return (
                  <Fragment key={entry.$id}>
                    {index > 0 && <View style={[styles.separator, { backgroundColor: palette.border.neutral }]} />}
                    {/* The switch sits beside the pressable part, so screen readers reach it on its own. */}
                    <View style={styles.row}>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`${entry.name}${count > 0 ? `, ${count} firing` : ''}`}
                        accessibilityState={{ expanded, disabled: !on }}
                        accessibilityHint="Shows its projects"
                        disabled={!on}
                        onPress={() => setOpen(expanded ? null : entry.$id)}
                        style={styles.organization}>
                        <SymbolView
                          name={{
                            ios: expanded ? 'chevron.down' : 'chevron.right',
                            android: expanded ? 'expand_more' : 'chevron_right',
                          }}
                          size={13}
                          tintColor={on ? palette.foreground.tertiary : palette.foreground.weak}
                        />
                        <View style={styles.text}>
                          <Text style={[styles.name, { color: palette.foreground.primary }]} numberOfLines={1}>
                            {entry.name}
                          </Text>
                          <Text style={[styles.detail, { color: palette.foreground.tertiary }]}>
                            {projects[index]?.data === undefined
                              ? ' '
                              : `${projects[index].data.length} project${projects[index].data.length === 1 ? '' : 's'}`}
                          </Text>
                        </View>
                        {count > 0 && <Firing count={count} />}
                      </Pressable>
                      <Toggle
                        accessibilityLabel={`Watch ${entry.name}`}
                        value={on}
                        onValueChange={(value) => {
                          setOrganizationEdits(toggle(mutedOrganizations, entry.$id, !value));
                          if (value) {
                            setOpen(entry.$id);
                          }
                        }}
                      />
                    </View>
                    {expanded && projectRows(index, true)}
                  </Fragment>
                );
              })}
        </View>
      )}
      <Text style={[styles.footer, { color: palette.foreground.tertiary }]}>
        New organizations and projects are watched automatically. Change any of this later in Settings.
      </Text>
    </SetupScreen>
  );
}

function Firing({ count }: { count?: number }) {
  const palette = usePalette();
  return (
    <View style={[styles.pill, { backgroundColor: palette.background.errorWeak }]}>
      <Text style={[styles.pillText, { color: palette.foreground.error }]}>
        {count === undefined ? 'Firing' : `${count} firing`}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  loading: {
    paddingVertical: space.xxl,
  },
  card: {
    borderRadius: radius.l,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  separator: {
    height: StyleSheet.hairlineWidth,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.m,
    paddingHorizontal: space.l,
    paddingVertical: space.m,
    minHeight: 52,
  },
  nested: {
    paddingLeft: space.xxl,
  },
  organization: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.m,
  },
  text: {
    flex: 1,
    gap: 2,
  },
  name: {
    fontSize: 16,
    fontWeight: '500',
  },
  project: {
    fontSize: 15,
  },
  detail: {
    fontSize: 13,
  },
  pill: {
    borderRadius: radius.xs,
    paddingHorizontal: space.s,
    paddingVertical: 2,
  },
  pillText: {
    fontSize: 12,
    fontWeight: '600',
  },
  footer: {
    fontSize: 13,
    lineHeight: 18,
    paddingHorizontal: space.xs,
  },
});
