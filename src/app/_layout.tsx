import '@/appwrite/client';
import '@/push/device';

import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { useColorScheme } from 'react-native';

import { SessionProvider, useSession } from '@/auth/session';
import { forgetQueries, QueryProvider } from '@/query/provider';
import { palettes, pink } from '@/theme/tokens';
import { useHeader } from '@/theme/use-header';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  return (
    <QueryProvider>
      <SessionProvider>
        <Navigator />
      </SessionProvider>
    </QueryProvider>
  );
}

function Navigator() {
  const { status } = useSession();
  const header = useHeader();
  const { contentStyle } = useHeader({ sides: true });
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const palette = palettes[scheme];
  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
  const theme = {
    ...base,
    colors: {
      ...base.colors,
      primary: pink[500],
      background: palette.background.default,
      card: palette.background.primary,
      text: palette.foreground.primary,
      border: palette.border.neutral,
    },
  };

  useEffect(() => {
    if (status !== 'loading') {
      SplashScreen.hideAsync();
    }
  }, [status]);

  // Covers an expired session as well as signing out.
  useEffect(() => {
    if (status === 'signedOut') {
      forgetQueries();
    }
  }, [status]);

  if (status === 'loading') {
    return null;
  }

  return (
    <ThemeProvider value={theme}>
      <StatusBar style="auto" />
      <Stack screenOptions={header}>
        <Stack.Protected guard={status === 'signedOut'}>
          <Stack.Screen name="sign-in" options={{ headerShown: false }} />
        </Stack.Protected>
        <Stack.Protected guard={status === 'mfa'}>
          <Stack.Screen name="mfa" options={{ title: 'Verify it’s you', headerLargeTitle: true, contentStyle }} />
        </Stack.Protected>
        <Stack.Protected guard={status === 'signedIn'}>
          <Stack.Screen name="(app)" options={{ headerShown: false }} />
        </Stack.Protected>
      </Stack>
    </ThemeProvider>
  );
}
