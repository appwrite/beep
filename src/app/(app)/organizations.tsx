import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { ScrollView, StyleSheet, View } from 'react-native';

import { useOrganization } from '@/organizations/context';
import { Row, Section } from '@/components/section';
import { space } from '@/theme/tokens';
import { usePalette } from '@/theme/use-palette';

/** Android's organization picker; iOS picks from a toolbar menu. */
export default function Organizations() {
  const palette = usePalette();
  const { organizations, organization, select } = useOrganization();
  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      style={{ backgroundColor: palette.background.default }}
      contentContainerStyle={styles.content}>
      <Section footer="Home, projects and alerts follow the organization you pick.">
        {organizations.map((entry) => (
          <Row
            key={entry.$id}
            title={entry.name}
            accessory={
              entry.$id === organization?.$id ? (
                <SymbolView
                  name={{ ios: 'checkmark', android: 'check' }}
                  size={22}
                  tintColor={palette.foreground.accent}
                />
              ) : (
                <View />
              )
            }
            onPress={() => {
              select(entry.$id);
              router.back();
            }}
          />
        ))}
      </Section>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: space.l,
  },
});
