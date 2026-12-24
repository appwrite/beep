import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { AppState, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { isSetUp } from '@/setup/state';
import { play } from '@/store-update/play';
import { checkForUpdate, postponeRestart } from '@/store-update/prompt';
import { space } from '@/theme/tokens';
import { usePalette } from '@/theme/use-palette';

/**
 * Android only. While Home is in front, offers a new version from Google Play, and a restart once it's downloaded.
 * Updating is optional, so any failure stays silent.
 */
export function StoreUpdateCard() {
  const palette = usePalette();
  const [ready, setReady] = useState(false);
  const [restarting, setRestarting] = useState(false);

  useFocusEffect(
    useCallback(() => {
      // A new install shows Home for a moment before setup opens over it.
      if (play === null || !isSetUp()) {
        return;
      }
      const updater = play;
      const check = () => {
        checkForUpdate(updater)
          .then(setReady)
          .catch(() => undefined);
      };
      check();
      const downloaded = updater.addListener('onDownloaded', check);
      const foreground = AppState.addEventListener('change', (state) => state === 'active' && check());
      return () => {
        downloaded.remove();
        foreground.remove();
      };
    }, []),
  );

  if (!ready) {
    return null;
  }

  function restart() {
    setRestarting(true);
    play
      ?.restart()
      .catch(() => undefined)
      .finally(() => setRestarting(false));
  }

  return (
    <Card style={styles.card}>
      <Text accessibilityRole="header" style={[styles.title, { color: palette.foreground.primary }]}>
        Update ready
      </Text>
      <Text style={[styles.body, { color: palette.foreground.secondary }]}>
        A new version of Beep is downloaded. Restart to finish updating.
      </Text>
      <View style={styles.actions}>
        <Button title="Restart" loading={restarting} onPress={restart} />
        <Button
          title="Not now"
          variant="secondary"
          onPress={() => {
            postponeRestart();
            setReady(false);
          }}
        />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: space.s,
  },
  title: {
    fontSize: 17,
    fontWeight: '600',
  },
  body: {
    fontSize: 15,
    lineHeight: 21,
  },
  actions: {
    marginTop: space.s,
    gap: space.s,
  },
});
