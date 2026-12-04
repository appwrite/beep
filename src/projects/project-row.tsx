import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { Sparkline } from '@/charts/sparkline';
import { Card } from '@/components/card';
import { Row } from '@/components/section';
import { ContextMenu } from '@/menu/context-menu';
import { useProjectMenu } from '@/menu/menus';
import { StatusPill } from '@/components/status-pill';
import { type Project, regionName } from '@/projects/api';
import { fonts, space } from '@/theme/tokens';
import { usePalette } from '@/theme/use-palette';
import { compact, describeChange, formatChange } from '@/usage/format';
import { requestsQuery } from '@/usage/queries';

/**
 * A row's line stands for at least this many requests an hour at its top, so a project that hardly gets any
 * draws a low line instead of one stretched to the row's height, as busy as a project with millions.
 */
const quietHour = 60;

type CardProps = {
  name: string;
  detail: string;
  /** The figure the sparkline draws. */
  value?: string;
  values?: number[];
  firing?: number;
  label?: string;
  id?: string;
  loading?: boolean;
  /** Opens the row's menu; see `ContextMenu`. */
  onLongPress?: () => void;
  /** Set by `ContextMenu` on iOS, where the link opens the project. */
  onPress?: () => void;
};

/** The same shape loading as loaded, so a row doesn't move anything when its data arrives. */
export function ProjectCard({
  name,
  detail,
  value,
  values = [],
  firing = 0,
  label,
  id,
  loading,
  onPress,
  onLongPress,
}: CardProps) {
  const palette = usePalette();
  return (
    <Card
      label={label}
      onLongPress={onLongPress}
      onPress={
        onPress ??
        (id === undefined
          ? undefined
          : () => router.push({ pathname: '/projects/[id]', params: { id } }, { withAnchor: true }))
      }>
      <View style={styles.top}>
        <Text style={[styles.name, { color: palette.foreground.primary }]} numberOfLines={1}>
          {name}
        </Text>
        <View style={styles.side}>
          {firing > 0 && <StatusPill status="firing" />}
          {/* A blank while loading, so the row is as tall as it will be with the figure. */}
          <Text style={[styles.value, { color: palette.foreground.primary }]}>{value ?? ' '}</Text>
        </View>
      </View>
      <Text style={[styles.detail, { color: palette.foreground.secondary }]} numberOfLines={1}>
        {detail}
      </Text>
      <Sparkline values={values} height={36} loading={loading} floor={quietHour} />
    </Card>
  );
}

/** A row loads its own requests when it scrolls into view, as the API has no per-organization equivalent. */
export function ProjectRow({ project, firing }: { project: Project; firing: number }) {
  const requests = useQuery(requestsQuery(project));
  const total = requests.data?.total ?? null;
  // Neutral rather than coloured: more requests is neither good nor bad news on its own.
  const change = requests.data?.change == null ? '' : ` · ${formatChange(requests.data.change)}`;
  const spoken = requests.data?.change == null ? '' : `, ${describeChange(requests.data.change)} on the day before`;
  const menu = useProjectMenu(project);
  return (
    <ContextMenu href={{ pathname: '/projects/[id]', params: { id: project.id } }} title={project.name} items={menu}>
      <ProjectCard
        id={project.id}
        name={project.name}
        detail={`${regionName(project.region)} · requests in 24h${change}`}
        value={total === null ? undefined : compact(total)}
        values={requests.data?.points.map((point) => point.value)}
        loading={requests.data === undefined && !requests.isError}
        firing={firing}
        label={`${project.name}, ${regionName(project.region)}${total === null ? '' : `, ${compact(total)} requests in 24 hours${spoken}`}`}
      />
    </ContextMenu>
  );
}

/** A project as one line of a grouped list, with its requests over the last day once they load. */
export function ProjectLine({ project, firing }: { project: Project; firing: number }) {
  const requests = useQuery(requestsQuery(project));
  const total = requests.data === undefined ? '' : ` · ${compact(requests.data.total)} requests in 24h`;
  const menu = useProjectMenu(project);
  return (
    <ContextMenu href={{ pathname: '/projects/[id]', params: { id: project.id } }} title={project.name} items={menu}>
      <Row
        title={project.name}
        subtitle={`${regionName(project.region)}${total}`}
        accessory={firing > 0 ? <StatusPill status="firing" /> : undefined}
        onPress={() =>
          router.navigate({ pathname: '/projects/[id]', params: { id: project.id } }, { withAnchor: true })
        }
      />
    </ContextMenu>
  );
}

const styles = StyleSheet.create({
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.s,
  },
  name: {
    flexShrink: 1,
    fontFamily: fonts.brand,
    fontWeight: '500',
    fontSize: 18,
    letterSpacing: -0.2,
  },
  side: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.s,
  },
  value: {
    fontFamily: fonts.brand,
    fontWeight: '500',
    fontSize: 20,
    letterSpacing: -0.3,
    fontVariant: ['tabular-nums'],
  },
  detail: {
    fontSize: 14,
    marginBottom: space.s,
  },
});
