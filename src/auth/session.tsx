import * as SecureStore from 'expo-secure-store';
import * as WebBrowser from 'expo-web-browser';
import { createContext, type ReactNode, use, useCallback, useEffect, useMemo, useState } from 'react';
import { AppwriteException, type AuthenticationFactor, type Models, OAuthProvider } from 'react-native-appwrite';

import { account, client, demo } from '@/appwrite/client';
import { demoUser } from '@/auth/demo';
import { forgetDevice } from '@/push/device';

/** Key of the session secret an OAuth sign-in hands back; email sign-ins keep theirs in the cookie store. */
const sessionKey = 'session';

/** The OAuth redirect lands on the console project's native callback scheme. */
const callbackScheme = 'appwrite-callback-console://';

export type Status = 'loading' | 'signedOut' | 'mfa' | 'signedIn';

export type User = Models.User<Models.Preferences>;

type Session = {
  status: Status;
  user: User | null;
  signIn: (email: string, password: string) => Promise<void>;
  signInWithOAuth: (provider: OAuthProvider.Github | OAuthProvider.Google) => Promise<void>;
  challenge: (factor: AuthenticationFactor) => Promise<string>;
  verify: (challengeId: string, otp: string) => Promise<void>;
  refresh: () => Promise<void>;
  signOut: () => Promise<void>;
};

const SessionContext = createContext<Session | null>(null);

export function useSession(): Session {
  const session = use(SessionContext);
  if (session === null) {
    throw new Error('useSession must be used inside SessionProvider');
  }
  return session;
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>('loading');
  const [user, setUser] = useState<User | null>(null);

  const refresh = useCallback(async () => {
    if (demo) {
      setUser(demoUser);
      setStatus('signedIn');
      return;
    }
    try {
      setUser(await account.get());
      setStatus('signedIn');
    } catch (error) {
      setUser(null);
      setStatus(
        error instanceof AppwriteException && error.type === 'user_more_factors_required' ? 'mfa' : 'signedOut',
      );
    }
  }, []);

  useEffect(() => {
    (async () => {
      const secret = await SecureStore.getItemAsync(sessionKey);
      if (secret !== null) {
        client.setSession(secret);
      }
      await refresh();
    })();
  }, [refresh]);

  const signIn = useCallback(
    async (email: string, password: string) => {
      await account.createEmailPasswordSession({ email, password });
      await refresh();
    },
    [refresh],
  );

  const signInWithOAuth = useCallback(
    async (provider: OAuthProvider.Github | OAuthProvider.Google) => {
      // Without success and failure URLs the console redirects to its native callback with the session secret.
      const url = account.createOAuth2Session({ provider });
      if (!url) {
        return;
      }
      const result = await WebBrowser.openAuthSessionAsync(url.toString(), callbackScheme);
      if (result.type !== 'success') {
        return;
      }
      const params = new URL(result.url).searchParams;
      const error = params.get('error');
      if (error !== null) {
        throw new Error(readError(error));
      }
      const secret = params.get('secret');
      if (secret === null) {
        throw new Error('The sign-in did not return a session.');
      }
      client.setSession(secret);
      await SecureStore.setItemAsync(sessionKey, secret);
      await refresh();
    },
    [refresh],
  );

  const challenge = useCallback(async (factor: AuthenticationFactor) => {
    const created = await account.createMfaChallenge({ factor });
    return created.$id;
  }, []);

  const verify = useCallback(
    async (challengeId: string, otp: string) => {
      await account.updateMfaChallenge({ challengeId, otp });
      await refresh();
    },
    [refresh],
  );

  const signOut = useCallback(async () => {
    if (!demo) {
      // Deleting the session also removes this device's push targets on the server.
      await account.deleteSession({ sessionId: 'current' }).catch(() => undefined);
    }
    client.setSession('');
    await SecureStore.deleteItemAsync(sessionKey);
    await forgetDevice();
    setUser(null);
    setStatus('signedOut');
  }, []);

  const value = useMemo(
    () => ({ status, user, signIn, signInWithOAuth, challenge, verify, refresh, signOut }),
    [status, user, signIn, signInWithOAuth, challenge, verify, refresh, signOut],
  );

  return <SessionContext value={value}>{children}</SessionContext>;
}

/** The failure redirect carries the error as JSON with a `message`. */
function readError(error: string): string {
  try {
    const parsed: unknown = JSON.parse(error);
    if (typeof parsed === 'object' && parsed !== null && 'message' in parsed && typeof parsed.message === 'string') {
      return parsed.message;
    }
  } catch {
    // Not JSON: show it as is.
  }
  return error;
}
