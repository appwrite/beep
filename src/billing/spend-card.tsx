import * as WebBrowser from 'expo-web-browser';
import { StyleSheet, Text, View } from 'react-native';

import { consoleUrl } from '@/appwrite/client';
import type { Spend } from '@/billing/api';
import { Card } from '@/components/card';
import { Label } from '@/components/label';
import type { Organization } from '@/organizations/api';
import { fonts, space } from '@/theme/tokens';
import { usePalette } from '@/theme/use-palette';
import { dollars } from '@/usage/format';

const date = new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', timeZone: 'UTC' });

/** Spend against budget. A tap opens billing in the console, since the app doesn't change plans or caps. */
export function SpendCard({ spend, organization }: { spend: Spend; organization: Organization }) {
  const palette = usePalette();
  const budget = organization.budget ?? null;
  const share = budget === null || budget === 0 ? null : spend.amount / budget;
  const tone =
    share === null || share < 0.75 ? palette.chart.line : share < 1 ? palette.chart.caution : palette.foreground.error;
  const details = [
    organization.plan,
    organization.cycleEnd === undefined ? undefined : `Next invoice ${date.format(new Date(organization.cycleEnd))}`,
    spend.credits > 0 ? `${dollars(spend.credits)} credits` : undefined,
  ].filter(Boolean);

  return (
    <Card
      label={`Spend so far: ${dollars(spend.amount)}`}
      onPress={() => WebBrowser.openBrowserAsync(`${consoleUrl}/organization-${organization.$id}/billing`)}>
      <Label>Spend this cycle</Label>
      <View style={styles.amounts}>
        <Text style={[styles.amount, { color: palette.foreground.primary }]}>{dollars(spend.amount)}</Text>
        {budget !== null && (
          <Text style={[styles.budget, { color: palette.foreground.secondary }]}>of {dollars(budget)} budget</Text>
        )}
      </View>
      {share !== null && (
        <View style={[styles.track, { backgroundColor: palette.background.neutralWeak }]}>
          <View style={[styles.fill, { width: `${Math.min(share, 1) * 100}%`, backgroundColor: tone }]} />
        </View>
      )}
      <Text style={[styles.details, { color: palette.foreground.tertiary }]}>{details.join(' · ')}</Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  amounts: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: space.s,
    marginTop: space.xxs,
  },
  amount: {
    fontFamily: fonts.brand,
    fontWeight: '500',
    fontSize: 28,
    letterSpacing: -0.4,
  },
  budget: {
    fontSize: 15,
  },
  track: {
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
    marginTop: space.xs,
  },
  fill: {
    height: 6,
    borderRadius: 3,
  },
  details: {
    fontSize: 13,
    marginTop: space.xs,
  },
});
