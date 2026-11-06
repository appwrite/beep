import { useCallback, useEffect, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { AuthenticationFactor, type Models } from 'react-native-appwrite';

import { account } from '@/appwrite/client';
import { useSession } from '@/auth/session';
import { Button } from '@/components/button';
import { TextField } from '@/components/text-field';
import { space } from '@/theme/tokens';
import { useLayout } from '@/theme/use-layout';
import { usePalette } from '@/theme/use-palette';

const hints: Record<AuthenticationFactor, string> = {
  [AuthenticationFactor.Totp]: 'Enter the 6-digit code from your authenticator app.',
  [AuthenticationFactor.Email]: 'We sent a 6-digit code to your email.',
  [AuthenticationFactor.Phone]: 'We sent a 6-digit code to your phone.',
  [AuthenticationFactor.Recoverycode]: 'Enter one of the recovery codes you saved when you turned on MFA.',
  [AuthenticationFactor.Custom]: 'Enter your verification code.',
};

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

  const start = useCallback(
    (next: AuthenticationFactor) => {
      setFactor(next);
      setChallengeId(null);
      setCode('');
      challenge(next)
        .then(setChallengeId)
        .catch((error: Error) => Alert.alert('Couldn’t start verification', error.message));
    },
    [challenge],
  );

  useEffect(() => {
    account
      .listMfaFactors()
      .then((list) => {
        const available = preferred(list);
        setFactors(available);
        if (available[0] !== undefined) {
          start(available[0]);
        }
      })
      .catch((error: Error) => {
        setFactors([]);
        Alert.alert('Couldn’t load your sign-in methods', error.message);
      });
  }, [start]);

  async function submit() {
    if (challengeId === null) {
      return;
    }
    setBusy(true);
    try {
      await verify(challengeId, code.trim());
    } catch (error) {
      Alert.alert('That code didn’t work', error instanceof Error ? error.message : String(error));
    } finally {
      setBusy(false);
    }
  }

  const others = (factors ?? []).filter((other) => other !== factor);

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={[styles.content, layout.reading]}
      style={{ backgroundColor: palette.background.default }}>
      <Text style={[styles.hint, { color: palette.foreground.secondary }]}>
        {factor === null ? 'Loading…' : hints[factor]}
      </Text>
      <TextField
        label={factor === AuthenticationFactor.Recoverycode ? 'Recovery code' : 'Code'}
        value={code}
        onChangeText={setCode}
        autoFocus
        autoCapitalize="none"
        autoComplete="one-time-code"
        textContentType="oneTimeCode"
        keyboardType={factor === AuthenticationFactor.Recoverycode ? 'default' : 'number-pad'}
        onSubmitEditing={submit}
      />
      <Button title="Verify" loading={busy} disabled={challengeId === null || code.trim() === ''} onPress={submit} />
      {factors !== null && (
        <View style={styles.others}>
          {others.map((other) => (
            <Button key={other} title={label(other)} variant="secondary" onPress={() => start(other)} />
          ))}
          <Button title="Use another account" variant="secondary" onPress={signOut} />
        </View>
      )}
    </ScrollView>
  );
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
});
