import { useQuery } from '@tanstack/react-query';
import { SymbolView } from 'expo-symbols';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import {
  formatAcknowledged,
  formatAgo,
  formatComparison,
  formatDuration,
  formatTime,
  metricLabel,
  ratio,
} from '@/alerts/format';
import { type Alert, findMonitor, isAcknowledged, isBudget, type Monitor, projectOf } from '@/alerts/model';
import { formatCode, formatLatency, isProbe, probeIcon, probeShortTarget } from '@/alerts/probe';
import { monitorsQuery } from '@/alerts/queries';
import { severityLabels, severityOf } from '@/alerts/severity';
import { TargetLine } from '@/alerts/target-line';
import { StatusPill } from '@/components/status-pill';
import { ContextMenu } from '@/menu/context-menu';
import { useAlertMenu } from '@/menu/menus';
import { useOrganization } from '@/organizations/context';
import { useProjectNames } from '@/projects/use-names';
import { fonts, radius, space } from '@/theme/tokens';
import { usePalette } from '@/theme/use-palette';

type Props = {
  alert: Alert;
  onPress?: () => void;
  inset?: boolean;
  /** The organization the alert is in; the selected one when left out. */
  organizationId?: string;
  /** Leaves out the firing or resolved pill where a section heading already says it. */
  status?: boolean;
};

/** An alert as a card, whose long press offers acknowledging it, snoozing, muting its project and more. */
export function AlertRow({ alert, onPress, inset = true, organizationId, status = true }: Props) {
  const { organization } = useOrganization();
  const id = organizationId || organization?.$id || '';
  const menu = useAlertMenu(alert, id);
  // A probe's alert doesn't say what it checks; its monitor does, and the list has usually loaded them already.
  const monitors = useQuery({ ...monitorsQuery(id || null), enabled: id !== '' && isProbe(alert) });
  const monitor = findMonitor(monitors.data, alert.monitorId, projectOf(alert));
  const names = useProjectNames(id || null);
  const where = isBudget(alert)
    ? 'Organization budget'
    : alert.projectName || names.get(projectOf(alert)) || projectOf(alert);
  return (
    <ContextMenu
      href={{ pathname: '/alerts/[id]', params: { id: alert.$id, organizationId: id } }}
      title={alert.name}
      items={menu}>
      <Card alert={alert} where={where} monitor={monitor} onPress={onPress} inset={inset} status={status} />
    </ContextMenu>
  );
}

function Card({
  alert,
  where,
  monitor,
  onPress,
  onLongPress,
  inset,
  status,
}: {
  alert: Alert;
  /** The project's name, or the organization budget. */
  where: string;
  monitor?: Monitor;
  onPress?: () => void;
  onLongPress?: () => void;
  inset: boolean;
  status: boolean;
}) {
  const palette = usePalette();
  const firing = alert.status === 'firing';
  // The gauge runs to 125% of the threshold, so the threshold mark sits at 80%.
  const fill = Math.min(ratio(alert, firing ? alert.value : alert.peak), 1.25) / 1.25;
  const probe = isProbe(alert);
  const target = monitor === undefined ? '' : probeShortTarget(monitor);
  // The code the target answered with lives on the monitor, so it's only this alert's while the same failure fires.
  const code = firing && monitor?.result === alert.result ? formatCode(alert.type, monitor?.code) : '';

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${alert.name}, ${alert.status}, ${severityLabels[severityOf(alert)]}${isAcknowledged(alert) ? ', acknowledged' : ''}`}
      onPress={onPress}
      onLongPress={onLongPress}
      style={({ pressed }) => [
        styles.card,
        inset && styles.inset,
        {
          backgroundColor: pressed ? palette.surface.raised : palette.surface.card,
          // A firing alert's edge is red, so it never reads like one in the history.
          borderColor: firing ? palette.border.error : palette.surface.edge,
          borderWidth: firing ? 1 : StyleSheet.hairlineWidth,
        },
      ]}>
      <View style={styles.top}>
        <View style={styles.pills}>
          {status && <StatusPill status={alert.status} />}
          <StatusPill status={severityOf(alert)} />
          {isBudget(alert) && <StatusPill status="budget" />}
        </View>
        <Text style={[styles.time, { color: palette.foreground.tertiary }]}>
          {firing ? formatAgo(alert.$createdAt) : formatTime(alert.resolvedAt || alert.$updatedAt)}
        </Text>
      </View>
      {probe ? (
        // The type is an icon before the name, and the target takes the line a usage alert gives its metric.
        <>
          <View style={styles.title}>
            <SymbolView name={probeIcon(alert.type)} size={16} tintColor={palette.foreground.secondary} />
            <Text style={[styles.name, styles.shrink, { color: palette.foreground.primary }]} numberOfLines={1}>
              {alert.name}
            </Text>
          </View>
          <TargetLine
            target={target || metricLabel(alert)}
            after={where}
            style={[styles.where, { color: palette.foreground.secondary }]}
          />
        </>
      ) : (
        <>
          <Text style={[styles.name, { color: palette.foreground.primary }]} numberOfLines={1}>
            {alert.name}
          </Text>
          <Text style={[styles.where, { color: palette.foreground.secondary }]} numberOfLines={1}>
            {metricLabel(alert)} · {where}
          </Text>
        </>
      )}
      <View style={styles.reading}>
        <Text
          style={[
            styles.comparison,
            { color: probe && firing ? palette.foreground.error : palette.foreground.primary },
          ]}>
          {formatComparison(alert)}
          {code !== '' && ` · ${code}`}
        </Text>
        {!firing && alert.resolvedAt !== null ? (
          <Text style={[styles.duration, { color: palette.foreground.tertiary }]}>
            fired for {formatDuration(alert.$createdAt, alert.resolvedAt)}
          </Text>
        ) : (
          probe && (
            <Text style={[styles.duration, { color: palette.foreground.tertiary }]}>{formatLatency(alert.value)}</Text>
          )
        )}
      </View>
      {/* A probe has no threshold to measure the reading against. */}
      {!probe && (
        <View style={[styles.track, { backgroundColor: palette.surface.raised }]}>
          <View
            style={[
              styles.fill,
              {
                width: `${fill * 100}%`,
                backgroundColor: !firing
                  ? palette.foreground.tertiary
                  : isBudget(alert)
                    ? palette.chart.severity.warning
                    : palette.foreground.error,
              },
            ]}
          />
          <View style={[styles.mark, { backgroundColor: palette.foreground.primary }]} />
        </View>
      )}
      {isAcknowledged(alert) && (
        <Text style={[styles.acknowledged, { color: palette.foreground.tertiary }]} numberOfLines={1}>
          {formatAcknowledged(alert)} · {formatAgo(alert.acknowledgedAt!)}
        </Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  inset: {
    marginHorizontal: space.l,
  },
  card: {
    padding: space.l,
    gap: space.xs,
    borderRadius: radius.l,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
  },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.s,
    marginBottom: space.xxs,
  },
  pills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    flexShrink: 1,
    gap: space.xs,
  },
  time: {
    fontSize: 13,
  },
  name: {
    fontFamily: fonts.brand,
    fontWeight: '500',
    fontSize: 18,
    letterSpacing: -0.2,
  },
  where: {
    fontSize: 14,
  },
  title: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.s,
  },
  shrink: {
    flexShrink: 1,
  },
  reading: {
    flexDirection: 'row',
    gap: space.s,
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginTop: space.s,
  },
  comparison: {
    flexShrink: 1,
    fontSize: 15,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
  },
  duration: {
    fontSize: 13,
  },
  acknowledged: {
    fontSize: 13,
    marginTop: space.xs,
  },
  track: {
    height: 4,
    borderRadius: 2,
    overflow: 'hidden',
    marginTop: space.xs,
  },
  fill: {
    height: 4,
    borderRadius: 2,
  },
  mark: {
    position: 'absolute',
    left: '80%',
    width: 2,
    top: 0,
    bottom: 0,
    opacity: 0.4,
  },
});
