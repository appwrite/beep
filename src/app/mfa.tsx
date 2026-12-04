import { useCallback, useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { AppwriteException, AuthenticationFactor, type Models } from 'react-native-appwrite';

import { account } from '@/appwrite/client';
import { useSession } from '@/auth/session';
import { Button } from '@/components/button';
import { TextField } from '@/components/text-field';
import { radius, space } from '@/theme/tokens';
import { useLayout } from '@/theme/use-layout';
import { usePalette } from '@/theme/use-palette';

const hints: Record<AuthenticationFactor, string> = {
  [AuthenticationFactor.Totp]: 'Enter the 6-digit code from your authenticator app.',
  [AuthenticationFactor.Email]: 'We sent a 6-digit code to your email.',
  [AuthenticationFactor.Phone]: 'We sent a 6-digit code to your phone.',
  [AuthenticationFactor.Recoverycode]: 'Enter one of the recovery codes you saved when you turned on MFA.',
  [AuthenticationFactor.Custom]: 'Enter your verification code.',
};

/** Authenticator, email and phone codes are six digits; recovery codes aren't. */
const codeLength = 6;

/** The second factor, in the order the console offers them. */
function preferred(factors: Models.MfaFactors): AuthenticationFactor[] {
  const available: AuthenticationFactor[] = [];
  if (factors.totp) available.push(AuthenticationFactor.Totp);
  if (factors.email) available.push(AuthenticationFactor.Email);
  if (factors.phone) available.push(AuthenticationFactor.Phone);
  if (factors.recoveryCode) available.push(AuthenticationFactor.Recoverycode);
  return available;
}

export default function Mfa() {
  const palette = usePalette();
  const layout = useLayout();
  const { challenge, verify, signOut } = useSession();
  const [factors, setFactors] = useState<AuthenticationFactor[] | null>(null);
  const [factor, setFactor] = useState<AuthenticationFactor | null>(null);
  const [challengeId, setChallengeId] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  // Shown on the screen rather than in a dialog, so the way back is still there once it's dismissed.
  const [failure, setFailure] = useState<string | null>(null);

  const start = useCallback(
    (next: AuthenticationFactor) => {
      setFactor(next);
      setChallengeId(null);
      setCode('');
      setFailure(null);
      challenge(next)
        .then(setChallengeId)
        .catch((error: Error) => setFailure(`Couldn’t start verification. ${error.message}`));
    },
    [challenge],
  );

  const load = useCallback(() => {
    account
      .listMfaFactors()
      .then((list) => {
        const available = preferred(list);
        setFactors(available);
        if (available[0] !== undefined) {
          start(available[0]);
        }
      })
      .catch((error: Error) => setFailure(`Couldn’t load your sign-in methods. ${error.message}`));
  }, [start]);

  useEffect(() => {
    load();
  }, [load]);

  // A failed list leaves no method to start yet; a failed code is sent again for the same method.
  function retry() {
    if (factor === null) {
      setFailure(null);
      load();
    } else {
      start(factor);
    }
  }

  async function submit(otp = code) {
    if (challengeId === null || busy) {
      return;
    }
    setBusy(true);
    try {
      await verify(challengeId, otp.trim());
    } catch (error) {
      setCode('');
      Alert.alert('Couldn’t verify', explain(error));
    } finally {
      setBusy(false);
    }
  }

  function change(text: string) {
    setCode(text);
    const otp = text.trim();
    if (factor !== AuthenticationFactor.Recoverycode && otp.length === codeLength && /^\d+$/.test(otp)) {
      submit(otp);
    }
  }

  const others = (factors ?? []).filter((other) => other !== factor);

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={[styles.content, layout.reading]}
      style={{ backgroundColor: palette.background.default }}>
      {/* A failure takes the hint's place, which holds two lines, rather than going in above the field. */}
      <Text
        style={[styles.hint, { color: failure === null ? palette.foreground.secondary : palette.foreground.error }]}>
        {failure ?? (factor !== null ? hints[factor] : 'Loading…')}
      </Text>
      <TextField
        label={factor === AuthenticationFactor.Recoverycode ? 'Recovery code' : 'Code'}
        value={code}
        onChangeText={change}
        autoFocus
        autoCapitalize="none"
        autoComplete="one-time-code"
        textContentType="oneTimeCode"
        keyboardType={factor === AuthenticationFactor.Recoverycode ? 'default' : 'number-pad'}
        onSubmitEditing={() => submit()}
      />
      <Button
        title="Verify"
        loading={busy}
        disabled={challengeId === null || code.trim() === ''}
        onPress={() => submit()}
      />
      {/* The other methods come with the list of them, so what's under them waits for it rather than being pushed. */}
      {(factors !== null || failure !== null) && (
        <>
          <View style={styles.others}>
            {failure !== null && <Button title="Try again" variant="secondary" onPress={retry} />}
            {others.map((other) => (
              <Button key={other} title={label(other)} variant="secondary" onPress={() => start(other)} />
            ))}
          </View>
          <View style={[styles.rule, { backgroundColor: palette.border.neutral }]} />
          <Pressable
            accessibilityRole="button"
            accessibilityHint="Signs out, so you can sign in with a different account"
            onPress={signOut}
            style={({ pressed }) => [styles.leave, pressed && { backgroundColor: palette.overlay.pressed }]}>
            <Text style={[styles.leaveTitle, { color: palette.foreground.error }]}>Use another account</Text>
          </Pressable>
        </>
      )}
    </ScrollView>
  );
}

/** A wrong or expired code reads as one; anything else, such as no connection, keeps the server's words. */
function explain(error: unknown): string {
  if (error instanceof AppwriteException && (error.type === 'user_invalid_token' || error.code === 401)) {
    return 'That code didn’t work. Check it and try again.';
  }
  return error instanceof Error ? error.message : String(error);
}

function label(factor: AuthenticationFactor): string {
  switch (factor) {
    case AuthenticationFactor.Totp:
      return 'Use your authenticator app';
    case AuthenticationFactor.Email:
      return 'Email me a code';
    case AuthenticationFactor.Phone:
      return 'Text me a code';
    case AuthenticationFactor.Recoverycode:
      return 'Use a recovery code';
    default:
      return 'Use another method';
  }
}

const styles = StyleSheet.create({
  content: {
    padding: space.xl,
    gap: space.l,
  },
  hint: {
    fontSize: 17,
    lineHeight: 24,
    // Two lines, the longest hint, so the field doesn't move when "Loading…" is replaced.
    minHeight: 48,
  },
  others: {
    marginTop: space.l,
    gap: space.m,
  },
  rule: {
    height: StyleSheet.hairlineWidth,
    marginTop: space.s,
  },
  leave: {
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.m,
    borderCurve: 'continuous',
  },
  leaveTitle: {
    fontSize: 17,
    fontWeight: '600',
  },
});
