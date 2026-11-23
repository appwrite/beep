import { useQuery } from '@tanstack/react-query';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { hasSavedPrefs } from '@/settings/prefs';
import { Watch } from '@/setup/watch';
import { WelcomeBack } from '@/setup/welcome-back';
import { usePalette } from '@/theme/use-palette';

/** Where setup starts: choosing what to watch, or, when the account chose on another device, a summary of that. */
export default function SetupStart() {
  const palette = usePalette();
  const saved = useQuery({ queryKey: ['prefs', 'saved'], queryFn: hasSavedPrefs });

  if (saved.isPending) {
    return (
      <View style={[styles.center, { backgroundColor: palette.background.default }]}>
        <ActivityIndicator />
      </View>
    );
  }
  // Unknown counts as never saved: choosing again only rewrites the same choices.
  return saved.data === true ? <WelcomeBack /> : <Watch />;
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
