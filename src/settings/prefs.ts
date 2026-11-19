import type { Models } from 'react-native-appwrite';

import { account, demo } from '@/appwrite/client';

/** The `snoozes` key that holds back every organization's pushes. */
export const everyOrganization = '*';

/**
 * Beep's settings, per person, in the console account's prefs under `beep`. The Notifications worker reads
 * them before every push: muted organizations and projects get none, `resolved: false` drops resolved pushes,
 * and `snoozes` holds back an organization's pushes (or every organization's, under `*`) until an ISO time.
 */
export type BeepPrefs = {
  mutedOrganizationIds: string[];
  mutedProjectIds: string[];
  resolved: boolean;
  snoozes: Record<string, string>;
};

const defaults: BeepPrefs = { mutedOrganizationIds: [], mutedProjectIds: [], resolved: true, snoozes: {} };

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
    snoozes: readSnoozes(fields.snoozes),
  };
}

/** Exactly an ISO 8601 date and time with its offset, as the server requires. */
const isoTime = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,6})?)?(Z|[+-]\d{2}:\d{2})$/;

/** Keeps the entries the server would honour: a key and an absolute date and time. */
function readSnoozes(value: unknown): Record<string, string> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return {};
  }
  return Object.fromEntries(
    Object.entries(value).filter(
      (entry): entry is [string, string] =>
        entry[0] !== '' &&
        typeof entry[1] === 'string' &&
        isoTime.test(entry[1]) &&
        !Number.isNaN(Date.parse(entry[1])),
    ),
  );
}

export type Snooze = {
  /** When the pushes come back. */
  until: Date;
  /** Whether it's a snooze of every organization rather than of this one. */
  everywhere: boolean;
};

/** What holds back the organization's pushes at `now`: the later of its own snooze and the one for every organization. */
export function snoozeOf(prefs: BeepPrefs, organizationId: string, now: Date = new Date()): Snooze | null {
  let found: Snooze | null = null;
  for (const key of [organizationId, everyOrganization]) {
    const value = prefs.snoozes[key];
    const until = value === undefined ? null : new Date(value);
    if (until !== null && until > now && (found === null || until > found.until)) {
      found = { until, everywhere: key === everyOrganization };
    }
  }
  return found;
}

/** Snoozes `key` (an organization ID or `*`) until `until`, dropping snoozes that have already ended. */
export function withSnooze(prefs: BeepPrefs, key: string, until: Date, now: Date = new Date()): BeepPrefs {
  return { ...prefs, snoozes: { ...running(prefs.snoozes, now), [key]: until.toISOString() } };
}

/** Ends whatever snoozes the organization: its own snooze and the one for every organization. */
export function withoutSnooze(prefs: BeepPrefs, organizationId: string, now: Date = new Date()): BeepPrefs {
  const { [organizationId]: _own, [everyOrganization]: _all, ...rest } = running(prefs.snoozes, now);
  return { ...prefs, snoozes: rest };
}

function running(snoozes: Record<string, string>, now: Date): Record<string, string> {
  return Object.fromEntries(Object.entries(snoozes).filter(([, until]) => new Date(until) > now));
}

let demoPrefs: Models.Preferences = { theme: 'dark' };

export async function loadProductUpdates(): Promise<boolean> {
  const prefs = demo ? demoPrefs : await account.getPrefs();
  return (prefs as Record<string, unknown>).beepProductUpdates !== false;
}

// Account preference writes replace the entire document. Serialize writes from this runtime so a
// changelog opt-out and an incident setting changed together both survive.
let saving = Promise.resolve();
function patchPrefs(fields: Record<string, unknown>): Promise<void> {
  const write = saving.then(async () => {
    const prefs = { ...(demo ? demoPrefs : await account.getPrefs()), ...fields };
    if (demo) {
      demoPrefs = prefs;
    } else {
      await account.updatePrefs({ prefs });
    }
  });
  saving = write.catch(() => undefined);
  return write;
}

export function saveProductUpdates(enabled: boolean): Promise<void> {
  return patchPrefs({ beepProductUpdates: enabled });
}

export async function loadPrefs(): Promise<BeepPrefs> {
  return readPrefs(demo ? demoPrefs : await account.getPrefs());
}

/**
 * Saves `beep`. `updatePrefs` replaces the whole object, so this re-reads the latest prefs first and keeps
 * every other key (the console's own settings) as it is.
 */
export async function savePrefs(beep: BeepPrefs): Promise<BeepPrefs> {
  await patchPrefs({ beep });
  return beep;
}

/**
 * Reads `prefs.beep` from the server, changes it and saves it, for changes made away from any screen, such as from a
 * notification's button, where no copy is cached to start from.
 */
export async function changePrefs(change: (current: BeepPrefs) => BeepPrefs): Promise<BeepPrefs> {
  return savePrefs(change(await loadPrefs()));
}
