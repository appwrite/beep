import type { Models } from 'react-native-appwrite';

import { account, demo } from '@/appwrite/client';

/**
 * Beep's settings, per person, in the console account's prefs under `beep`. The Notifications worker reads
 * them before every push: muted organizations and projects get none, and `resolved: false` drops resolved pushes.
 */
export type BeepPrefs = {
  mutedOrganizationIds: string[];
  mutedProjectIds: string[];
  resolved: boolean;
};

const defaults: BeepPrefs = { mutedOrganizationIds: [], mutedProjectIds: [], resolved: true };

/** Reads `prefs.beep`, treating anything malformed as unset, as the server does. */
export function readPrefs(prefs: Models.Preferences): BeepPrefs {
  const beep = (prefs as Record<string, unknown>).beep;
  if (typeof beep !== 'object' || beep === null) {
    return defaults;
  }
  const fields = beep as Record<string, unknown>;
  const ids = (value: unknown): string[] =>
    Array.isArray(value) ? value.filter((id): id is string => typeof id === 'string') : [];
  return {
    mutedOrganizationIds: ids(fields.mutedOrganizationIds),
    mutedProjectIds: ids(fields.mutedProjectIds),
    resolved: fields.resolved !== false,
  };
}

let demoPrefs: Models.Preferences = { theme: 'dark' };

export async function loadPrefs(): Promise<BeepPrefs> {
  return readPrefs(demo ? demoPrefs : await account.getPrefs());
}

/**
 * Saves `beep`. `updatePrefs` replaces the whole object, so this re-reads the latest prefs first and keeps
 * every other key (the console's own settings) as it is.
 */
export async function savePrefs(beep: BeepPrefs): Promise<BeepPrefs> {
  const current = demo ? demoPrefs : await account.getPrefs();
  const prefs = { ...current, beep };
  if (demo) {
    demoPrefs = prefs;
  } else {
    await account.updatePrefs({ prefs });
  }
  return beep;
}
