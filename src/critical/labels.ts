import type { Critical } from '@/critical/permission';

/** Where critical alerts stand, as Settings and the setup screen both show it. */
export const labels: Record<Critical, string> = {
  allowed: 'On',
  available: 'Not set up',
  off: 'Off',
  unavailable: 'Not available yet',
};
