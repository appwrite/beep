import * as WebBrowser from 'expo-web-browser';
import { useRef, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  ScrollView,
  StyleSheet,
  Text,
  type TextInputInstance,
  useColorScheme,
  View,
} from 'react-native';
import { AppwriteException, OAuthProvider } from 'react-native-appwrite';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { consoleUrl } from '@/appwrite/client';
import { useSession } from '@/auth/session';
import { Button } from '@/components/button';
import { Logo } from '@/components/logo';
import { TextField } from '@/components/text-field';
import { fonts, space } from '@/theme/tokens';
import { useLayout } from '@/theme/use-layout';
import { usePalette } from '@/theme/use-palette';

type Pending = 'email' | OAuthProvider.Github | OAuthProvider.Google | null;

export default function SignIn() {
  const palette = usePalette();
  const layout = useLayout();
  const dark = useColorScheme() === 'dark';
  const insets = useSafeAreaInsets();
  const { signIn, signInWithOAuth } = useSession();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [pending, setPending] = useState<Pending>(null);
  const passwordRef = useRef<TextInputInstance>(null);

  async function run(kind: Exclude<Pending, null>, action: () => Promise<void>) {
    setPending(kind);
    try {
      await action();
    } catch (error) {
      Alert.alert(
        'Couldn’t sign in',
        error instanceof AppwriteException || error instanceof Error ? error.message : String(error),
      );
    } finally {
      setPending(null);
    }
  }

  const disabled = pending !== null;

  return (
    <KeyboardAvoidingView
      behavior="padding"
      style={[
        styles.screen,
        { paddingLeft: insets.left, paddingRight: insets.right, backgroundColor: palette.background.default },
      ]}>
      <View pointerEvents="none" style={styles.light} />
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + 72, paddingBottom: insets.bottom + space.xl },
          layout.reading,
        ]}
        keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <Logo height={32} />
          <Text style={[styles.tagline, { color: palette.foreground.secondary }]}>
            Your Appwrite Cloud projects, alerts and updates, wherever you are.
          </Text>
        </View>

        <View style={styles.form}>
          <Button
            title="Continue with GitHub"
            variant="secondary"
            image={dark ? require('@/assets/brand/github-white.svg') : require('@/assets/brand/github.svg')}
            loading={pending === OAuthProvider.Github}
            disabled={disabled}
            onPress={() => run(OAuthProvider.Github, () => signInWithOAuth(OAuthProvider.Github))}
          />
          <Button
            title="Continue with Google"
            variant="secondary"
            image={require('@/assets/brand/google.svg')}
            loading={pending === OAuthProvider.Google}
            disabled={disabled}
            onPress={() => run(OAuthProvider.Google, () => signInWithOAuth(OAuthProvider.Google))}
          />
        </View>

        <View style={styles.divider}>
          <View style={[styles.rule, { backgroundColor: palette.border.strong }]} />
          <Text style={[styles.or, { color: palette.foreground.tertiary }]}>OR</Text>
          <View style={[styles.rule, { backgroundColor: palette.border.strong }]} />
        </View>

        <View style={styles.form}>
          <TextField
            label="Email"
            value={email}
            onChangeText={setEmail}
            placeholder="you@company.com"
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            textContentType="username"
            returnKeyType="next"
            onSubmitEditing={() => passwordRef.current?.focus()}
          />
          <TextField
            ref={passwordRef}
            label="Password"
            value={password}
            onChangeText={setPassword}
            placeholder="Your console password"
            secureTextEntry
            autoComplete="current-password"
            textContentType="password"
            returnKeyType="go"
            onSubmitEditing={() => run('email', () => signIn(email.trim(), password))}
          />
          <Button
            title="Sign in"
            loading={pending === 'email'}
            disabled={disabled || email.trim() === '' || password === ''}
            onPress={() => run('email', () => signIn(email.trim(), password))}
          />
        </View>

        <Text style={[styles.footer, { color: palette.foreground.secondary }]}>
          New to Appwrite?{' '}
          <Text
            accessibilityRole="link"
            style={{ color: palette.foreground.accent, fontWeight: '600' }}
            onPress={() => WebBrowser.openBrowserAsync(`${consoleUrl}/register`)}>
            Create an account
          </Text>
        </Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  light: {
    position: 'absolute',
    top: -260,
    left: -120,
    right: -120,
    height: 560,
    experimental_backgroundImage:
      'radial-gradient(circle at 50% 50%, rgba(253, 54, 110, 0.22) 0%, rgba(253, 54, 110, 0) 60%)',
  },
  content: {
    paddingHorizontal: space.xl,
    gap: space.xxl,
  },
  header: {
    gap: space.m,
  },
  tagline: {
    fontSize: 17,
    lineHeight: 24,
  },
  form: {
    gap: space.l,
  },
  divider: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.m,
  },
  rule: {
    flex: 1,
    height: StyleSheet.hairlineWidth,
  },
  or: {
    fontFamily: fonts.mono,
    fontSize: 12,
    letterSpacing: 0.6,
  },
  footer: {
    textAlign: 'center',
    fontSize: 15,
  },
});
