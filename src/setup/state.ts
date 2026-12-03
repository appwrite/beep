import { Storage } from 'expo-sqlite/kv-store';

import { hasPushTarget } from '@/push/device';

/** Set once this install has been through setup or skipped it. */
const doneKey = 'setupDone';
/** Set once a setup push reached this device and the person saw it. */
const checkedKey = 'setupChecked';
/** Set when the person hides Home's setup checklist. */
const hiddenKey = 'setupHidden';
/** Home's notification card from before setup, whose "Not now" means the install has been used. */
const dismissedKey = 'notificationsDismissed';

/**
 * Whether this install has been set up. Installs from before setup count as set up once they registered for pushes or
 * answered Home's notification card, so an update never walks someone through it again.
 */
export function isSetUp(): boolean {
  if (Storage.getItemSync(doneKey) !== null) {
    return true;
  }
  const earlier = hasPushTarget() || Storage.getItemSync(dismissedKey) !== null;
  if (earlier) {
    Storage.setItemSync(doneKey, '1');
  }
  return earlier;
}

export function markSetUp(): void {
  Storage.setItemSync(doneKey, '1');
}

export function isChecked(): boolean {
  return Storage.getItemSync(checkedKey) !== null;
}

export function markChecked(): void {
  Storage.setItemSync(checkedKey, '1');
}

export function isHidden(): boolean {
  return Storage.getItemSync(hiddenKey) !== null;
}

export function hide(): void {
  Storage.setItemSync(hiddenKey, '1');
}
