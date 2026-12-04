import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { type Day, days, span, totals } from '@/alerts/activity';
import type { Monitor } from '@/alerts/model';
import { activityQuery } from '@/alerts/queries';
import { severities, severityLabels } from '@/alerts/severity';
import { Bars } from '@/charts/bars';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Label } from '@/components/label';
import { fonts, space } from '@/theme/tokens';
import { usePalette } from '@/theme/use-palette';

const short = new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric' });

const plural = (count: number, noun: string) => `${count} ${noun}${count === 1 ? '' : 's'}`;

function busiest(counted: Day[]): Day {
  return counted.reduce((most, day) => (day.fired > most.fired ? day : most), counted[0]);
}

type Props = {
  organizationId: string | null;
  /** Undefined while they load. With none set and nothing fired, the card points to the console instead. */
  monitors?: Monitor[];
  /** Opens the console where a monitor is set. */
  onSetUp: () => void;
};

/** How often the organization's monitors fired over the last two weeks, by day. Nothing here is usage or billing. */
export function ActivityCard({ organizationId, monitors, onSetUp }: Props) {
  const palette = usePalette();
  const activity = useQuery(activityQuery(organizationId));
  const loading = activity.data === undefined && !activity.isError;
  const counted = days(activity.data ?? []);
  const fired = counted.reduce((total, day) => total + day.fired, 0);
  const levels = totals(counted);
  const critical = levels.critical;
  const firedLevels = severities.filter((level) => levels[level] > 0);
  const unset = activity.data !== undefined && fired === 0 && monitors?.length === 0;
  const title = `Alerts fired · last ${span} days`;

  if (unset) {
    return (
      <Card style={styles.card}>
        <Label>{title}</Label>
        <Bars days={counted} height={56} placeholder />
        <Button title="Set a monitor in console" variant="secondary" onPress={onSetUp} />
      </Card>
    );
  }

  const peak = busiest(counted);
  const detail = loading
    ? ' '
    : activity.isError
      ? 'Couldn’t load alerts. Pull to retry.'
      : fired === 0
        ? monitors === undefined
          ? 'Nothing fired'
          : `Nothing fired · ${plural(monitors.length, 'monitor')} watching`
        : [
            critical > 0 ? `${critical} critical` : 'None critical',
            peak.fired > 1 ? `busiest day ${short.format(peak.time)}, ${peak.fired} alerts` : null,
          ]
            .filter((part) => part !== null)
            .join(' · ');

  // The detail already says how many were critical.
  const breakdown = firedLevels
    .filter((level) => level !== 'critical')
    .map((level) => `${levels[level]} ${severityLabels[level].toLowerCase()}`)
    .join(', ');

  return (
    <Card
      style={styles.card}
      label={`${title}: ${loading ? 'loading' : [`${fired}`, detail, breakdown].filter(Boolean).join(', ')}`}
      onPress={() => router.navigate('/alerts')}>
      <View style={styles.hero}>
        <Label>{title}</Label>
        <Text style={[styles.value, { color: palette.foreground.primary }]}>{loading ? ' ' : String(fired)}</Text>
        <Text style={[styles.detail, { color: palette.foreground.secondary }]}>{detail}</Text>
      </View>
      <Bars days={counted} loading={loading} />
      <View style={styles.axis}>
        {[counted[0], counted[Math.floor(span / 2)]].map((day) => (
          <Text key={day.time} style={[styles.date, { color: palette.foreground.tertiary }]}>
            {short.format(day.time)}
          </Text>
        ))}
        <Text style={[styles.date, { color: palette.foreground.tertiary }]}>Today</Text>
      </View>
      {/* Always there, a line tall while the days load, so the card doesn't grow under what follows it. */}
      <View style={styles.legend}>
        {firedLevels.map((level) => (
          <View key={level} style={styles.key}>
            <View style={[styles.swatch, { backgroundColor: palette.chart.severity[level] }]} />
            <Text style={[styles.date, { color: palette.foreground.secondary }]}>
              {severityLabels[level]} {levels[level]}
            </Text>
          </View>
        ))}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: space.xl,
    gap: space.m,
  },
  hero: {
    gap: space.xxs,
  },
  value: {
    fontFamily: fonts.brand,
    fontWeight: '500',
    fontSize: 36,
    letterSpacing: -0.8,
  },
  detail: {
    fontSize: 14,
  },
  axis: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  date: {
    fontSize: 12,
    lineHeight: 16,
    fontVariant: ['tabular-nums'],
  },
  legend: {
    minHeight: 16,
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: space.l,
    rowGap: space.xs,
  },
  key: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
  },
  swatch: {
    width: 10,
    height: 10,
    borderRadius: 2,
  },
});
