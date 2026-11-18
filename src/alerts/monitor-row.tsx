import { SymbolView } from 'expo-symbols';
import { StyleSheet, Text, View } from 'react-native';

import { formatReading, formatWatched } from '@/alerts/format';
import { isBudget, type Monitor } from '@/alerts/model';
import {
  formatCode,
  formatInterval,
  formatLatency,
  isProbe,
  probeIcon,
  probeShortTarget,
  resultLabel,
} from '@/alerts/probe';
import { severityLabels, severityOf } from '@/alerts/severity';
import { TargetLine } from '@/alerts/target-line';
import { Card } from '@/components/card';
import { StatusPill } from '@/components/status-pill';
import { fonts, space } from '@/theme/tokens';
import { usePalette } from '@/theme/use-palette';

/**
 * A monitor the organization has set: what it watches and how close the reading is to firing. Cloud names
 * budget monitors after the threshold (`Budget cap reached`), which reads like something that already fired,
 * so the row leads with the metric and the reading and keeps the name as a footnote. A probe monitor's name says what
 * it checks, so it leads with that and reads as what its last check found, with its target in the footnote.
 */
export function MonitorRow({ monitor, project, onPress }: { monitor: Monitor; project: string; onPress?: () => void }) {
  const palette = usePalette();
  const firing = monitor.enabled && monitor.status === 'firing';
  const budget = isBudget(monitor);
  const probe = isProbe(monitor);
  const watched = budget ? 'Budget' : probe ? monitor.name : formatWatched(monitor);
  const target = probe ? probeShortTarget(monitor) : '';
  const reading = probe
    ? probeReading(monitor)
    : monitor.enabled
      ? formatReading(monitor)
      : `Paused · ${formatReading({ ...monitor, value: null })}`;
  const failing = probe && monitor.enabled && !!monitor.result && monitor.result !== 'ok';

  return (
    <Card
      onPress={onPress}
      label={`${probe ? `${watched}, ${target}, ${reading}` : `${watched}, ${reading}, ${monitor.name}`}, ${severityLabels[severityOf(monitor)]}${firing ? ', firing' : ''}`}
      style={styles.inset}>
      <View style={styles.top}>
        {probe ? (
          <View style={styles.title}>
            <SymbolView name={probeIcon(monitor.type)} size={15} tintColor={palette.foreground.secondary} />
            <Text style={[styles.name, { color: palette.foreground.primary }]} numberOfLines={1}>
              {watched}
            </Text>
          </View>
        ) : (
          <Text style={[styles.name, { color: palette.foreground.primary }]} numberOfLines={1}>
            {watched}
          </Text>
        )}
        <View style={styles.pills}>
          {firing && <StatusPill status="firing" />}
          <StatusPill status={severityOf(monitor)} />
        </View>
      </View>
      <Text
        style={[
          styles.reading,
          {
            color: failing
              ? palette.foreground.error
              : monitor.enabled
                ? palette.foreground.primary
                : palette.foreground.tertiary,
          },
        ]}>
        {reading}
      </Text>
      {probe ? (
        <TargetLine
          before={project}
          target={target || monitor.name}
          after={monitor.interval ? `every ${formatInterval(monitor.interval)}` : undefined}
          style={[styles.where, { color: palette.foreground.tertiary }]}
        />
      ) : (
        <Text style={[styles.where, { color: palette.foreground.tertiary }]} numberOfLines={1}>
          {budget ? 'Organization' : project} · {monitor.name}
        </Text>
      )}
    </Card>
  );
}

/** `Responding · 182 ms`, `Unexpected status code · HTTP 503` */
function probeReading(monitor: Monitor): string {
  let found: string[];
  if (!monitor.enabled) {
    found = ['Paused'];
  } else if (!monitor.result) {
    found = ['Waiting for the first check'];
  } else if (monitor.result === 'ok') {
    found = [resultLabel('ok'), monitor.latency == null ? '' : formatLatency(monitor.latency)];
  } else {
    found = [resultLabel(monitor.result), formatCode(monitor.type, monitor.code)];
  }
  return found.filter(Boolean).join(' · ');
}

const styles = StyleSheet.create({
  inset: {
    marginHorizontal: space.l,
  },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.s,
  },
  pills: {
    flexDirection: 'row',
    gap: space.xs,
  },
  title: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 1,
    gap: space.s,
  },
  name: {
    flexShrink: 1,
    fontFamily: fonts.brand,
    fontWeight: '500',
    fontSize: 17,
    letterSpacing: -0.2,
  },
  where: {
    fontSize: 13,
  },
  reading: {
    fontSize: 15,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
    marginTop: space.xxs,
  },
});
