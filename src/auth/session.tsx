import * as SecureStore from 'expo-secure-store';
import { Storage } from 'expo-sqlite/kv-store';
import * as WebBrowser from 'expo-web-browser';
import { createContext, type ReactNode, use, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Networking } from 'react-native';
import { AppwriteException, type AuthenticationFactor, type Models, OAuthProvider } from 'react-native-appwrite';

import { pendingKey as alertReadsKey } from '@/alerts/reads';
import { track } from '@/analytics/tracker';
import { account, client, demo } from '@/appwrite/client';
import { pendingKey as receiptsKey } from '@/appwrite/receipts';
import { demoUser } from '@/auth/demo';
import { accountKey, loadSession, savedAccountId, sessionKey } from '@/auth/stored';
import { forgetDevice } from '@/push/device';
import { onUnauthorized } from '@/query/provider';

/** The OAuth redirect lands on the console project's native callback scheme. */
const callbackScheme = 'appwrite-callback-console://';

/** How often to try the server again while the account is the saved copy. */
const retryDelay = 15_000;

export type Status = 'loading' | 'signedOut' | 'mfa' | 'signedIn';

export type User = Models.User<Models.Preferences>;

type Session = {
  status: Status;
  user: User | null;
  signIn: (email: string, password: string) => Promise<void>;
  signInWithOAuth: (provider: OAuthProvider.Github | OAuthProvider.Google) => Promise<void>;
  challenge: (factor: AuthenticationFactor) => Promise<string>;
  verify: (challengeId: string, otp: string) => Promise<void>;
  /** The account shown is the saved copy, because the server couldn't be reached to confirm it. */
  offline: boolean;
  refresh: () => Promise<void>;
  /** Resolves to whether the server ended the session; without a connection it's only ended on this device. */
  signOut: () => Promise<boolean>;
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
  // The account shown is the saved copy, because the server couldn't be reached to confirm it.
  const [offline, setOffline] = useState(false);
  // Moves on every sign-out, so a check that started before it can't sign the user back in.
  const generation = useRef(0);
  // No check starts while signing out, so none can save the account after it's been cleared.
  const closing = useRef(false);

  const refresh = useCallback(async () => {
    if (demo) {
      setUser(demoUser);
      setStatus('signedIn');
      return;
    }
    if (closing.current) {
      return;
    }
    const started = generation.current;
    try {
      const current = await account.get();
      if (generation.current !== started) {
        return;
      }
      setUser(current);
      setOffline(false);
      setStatus('signedIn');
      // Losing the saved copy only costs the next offline launch, so it mustn't undo this confirmation.
      Storage.setItem(accountKey, JSON.stringify(current)).catch(() => undefined);
    } catch (error) {
      if (generation.current !== started) {
        return;
      }
      // Only the server saying no ends the session; no connection or a server error keeps the saved account.
      if (error instanceof AppwriteException && error.code === 401) {
        const mfa = error.type === 'user_more_factors_required';
        setUser(null);
        setOffline(false);
        setStatus(mfa ? 'mfa' : 'signedOut');
        await Storage.removeItem(accountKey);
        if (!mfa) {
          // A dead OAuth session sent as a header would override the cookie of an email sign-in that follows.
          client.setSession('');
          await SecureStore.deleteItemAsync(sessionKey);
        }
        return;
      }
      const saved = await readAccount();
      if (generation.current !== started) {
        return;
      }
      if (saved === null) {
        setUser(null);
        setStatus('signedOut');
        return;
      }
      setUser(saved);
      setOffline(true);
      setStatus('signedIn');
    }
  }, []);

  // One check at a time, however many queries fail together.
  const checking = useRef<Promise<void> | null>(null);
  const check = useCallback(() => {
    checking.current ??= refresh().finally(() => {
      checking.current = null;
    });
    return checking.current;
  }, [refresh]);

  // A session can end while the app runs: a password change, a revoke from the console, or expiry. A 401 is also a
  // role missing a scope, so the check signs out only if the account can't be read either.
  useEffect(() => onUnauthorized(check), [check]);

  // Coming back to the app may be days later, so the session is confirmed then.
  useEffect(() => {
    if (status !== 'signedIn') {
      return;
    }
    const subscription = AppState.addEventListener('change', (state) => state === 'active' && check());
    return () => subscription.remove();
  }, [status, check]);

  // Confirms the saved account every so often until the server answers.
  useEffect(() => {
    if (!offline) {
      return;
    }
    const timer = setInterval(check, retryDelay);
    return () => clearInterval(timer);
  }, [offline, check]);

  useEffect(() => {
    (async () => {
      await loadSession();
      await refresh();
    })();
  }, [refresh]);

  const signIn = useCallback(
    async (email: string, password: string) => {
      await account.createEmailPasswordSession({ email, password });
      track('sign_in', { props: { method: 'email' } });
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
      track('sign_in', { props: { method: provider } });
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
    generation.current += 1;
    closing.current = true;
    let ended = true;
    try {
      if (!demo) {
        // Deleting the session also removes this device's push targets on the server.
        ended = await account.deleteSession({ sessionId: 'current' }).then(
          () => true,
          () => false,
        );
      }
      client.setSession('');
      await SecureStore.deleteItemAsync(sessionKey);
      // Reads queued under this account must never go out under the next account's session.
      const accountId = savedAccountId();
      if (accountId !== null) {
        await Storage.multiRemove([alertReadsKey(accountId), receiptsKey('changelog', accountId)]);
      }
      await Storage.removeItem(accountKey);
      await forgetDevice();
      if (!demo) {
        // An email sign-in's session is a cookie, which a failed delete leaves for the next launch to sign in with.
        // React Native can only clear them all; product updates' session went with `forgetDevice` above.
        await new Promise<void>((resolve) => Networking.clearCookies(() => resolve()));
      }
    } finally {
      closing.current = false;
    }
    setUser(null);
    setOffline(false);
    setStatus('signedOut');
    return ended;
  }, []);

  const value = useMemo(
    () => ({ status, user, signIn, signInWithOAuth, challenge, verify, offline, refresh, signOut }),
    [status, user, signIn, signInWithOAuth, challenge, verify, offline, refresh, signOut],
  );

  return <SessionContext value={value}>{children}</SessionContext>;
}

async function readAccount(): Promise<User | null> {
  try {
    const saved = await Storage.getItem(accountKey);
    return saved === null ? null : (JSON.parse(saved) as User);
  } catch {
    return null;
  }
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
