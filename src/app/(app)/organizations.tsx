import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { ScrollView, StyleSheet, View } from 'react-native';

import { useOrganization } from '@/organizations/context';
import { Row, Section } from '@/components/section';
import { space } from '@/theme/tokens';
import { useLayout } from '@/theme/use-layout';
import { usePalette } from '@/theme/use-palette';

/** Android's organization picker; iOS picks from a toolbar menu. */
export default function Organizations() {
  const palette = usePalette();
  const layout = useLayout();
  const { organizations, organization, select } = useOrganization();
  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      style={{ backgroundColor: palette.background.default }}
      contentContainerStyle={[styles.content, layout.reading]}>
      <Section footer="Home, projects and alerts follow the organization you pick.">
        {organizations.map((entry) => (
          <Row
            key={entry.$id}
            title={entry.name}
            selected={entry.$id === organization?.$id}
            accessory={
              entry.$id === organization?.$id ? (
                <SymbolView
                  name={{ ios: 'checkmark', android: 'check' }}
                  size={22}
                  tintColor={palette.foreground.accent}
                />
              ) : (
                <View style={styles.mark} />
              )
            }
            onPress={() => {
              select(entry.$id);
              router.back();
            }}
          />
        ))}
      </Section>
      {organization !== null && (
        <Section title={organization.name}>
          <Row
            title="Escalations"
            subtitle="Who an alert notifies, step by step"
            icon={{ android: 'campaign', ios: 'person.3.sequence' }}
            onPress={() => router.push('/escalations')}
          />
        </Section>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: space.l,
    gap: space.xxl,
  },
  mark: {
    width: 22,
    alignItems: 'center',
  },
});
