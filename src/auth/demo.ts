import type { Models } from 'react-native-appwrite';

/** The signed-in account in demo mode. */
export const demoUser = {
  $id: 'demo',
  $createdAt: '2026-01-12T09:00:00.000+00:00',
  $updatedAt: '2026-11-03T09:00:00.000+00:00',
  name: 'Walter O’Brien',
  email: 'walter@acme.dev',
  phone: '',
  emailVerification: true,
  phoneVerification: false,
  mfa: false,
  status: true,
  labels: [],
  passwordUpdate: '',
  registration: '2026-01-12T09:00:00.000+00:00',
  accessedAt: '2026-11-03T09:00:00.000+00:00',
  prefs: {},
  targets: [],
} as unknown as Models.User<Models.Preferences>;
