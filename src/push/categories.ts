/**
 * The button sets Beep's notifications show when long-pressed (iOS) or expanded (Android), and the buttons in them.
 * iOS reads an alert push's category from the notification service extension, and Android's presentation delegate
 * adds it; the notifications Beep posts itself name theirs. Identifiers can't hold `:` or `-`.
 */
export const categories = {
  firing: 'alert_firing',
  critical: 'alert_critical',
  resolved: 'alert_resolved',
  acknowledged: 'result_acknowledged',
  snoozed: 'result_snoozed',
  muted: 'result_muted',
  failed: 'result_failed',
  snoozeEnded: 'snooze_ended',
} as const;

export const actions = {
  acknowledge: 'acknowledge',
  snooze: 'snooze',
  mute: 'mute',
  open: 'open',
  undo: 'undo',
  resume: 'resume',
  extend: 'extend',
  unmute: 'unmute',
  retry: 'retry',
  again: 'again',
} as const;

export type Action = (typeof actions)[keyof typeof actions];
