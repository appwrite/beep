import * as SecureStore from 'expo-secure-store';
import { Storage } from 'expo-sqlite/kv-store';

import { client } from '@/appwrite/client';

/** Key of the last account the server confirmed, so the app opens signed in when it can't reach the server. */
export const accountKey = 'account';

/** The account last signed in, as saved on sign-in: for code that runs without a screen, like a push's button. */
export function savedAccountId(): string | null {
  try {
    const saved = Storage.getItemSync(accountKey);
    return saved === null ? null : (JSON.parse(saved) as { $id: string }).$id;
  } catch {
    return null;
  }
}

/** Key of the session secret an OAuth sign-in hands back; email sign-ins keep theirs in the cookie store. */
export const sessionKey = 'session';

/**
 * Gives the client the saved OAuth session, which only lives in memory once set. Every runtime has to: the app's,
 * and the headless one Android starts for a push's button when the app isn't running.
 */
export async function loadSession(): Promise<void> {
  const secret = await SecureStore.getItemAsync(sessionKey);
  if (secret) {
    client.setSession(secret);
  }
}
