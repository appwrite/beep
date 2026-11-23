import { type Alert, isBudget, type Monitor } from '@/alerts/model';

/** How urgent a monitor's alerts are, in the levels the console sets. Only `critical` rings through silent mode. */
export type Severity = 'info' | 'warning' | 'error' | 'critical';

/** Most urgent first, the order a list of levels reads in. */
export const severities: Severity[] = ['critical', 'error', 'warning', 'info'];

export const severityLabels: Record<Severity, string> = {
  critical: 'Critical',
  error: 'Error',
  warning: 'Warning',
  info: 'Info',
};

/**
 * The level a monitor or alert has. Servers from before severities send only `critical`, so the rest read as the
 * console's default, `warning`. Budgets always read as `warning`: spending past a threshold is a heads-up, not an
 * outage, whatever level the billing settings gave it.
 */
export function severityOf(
  subject: Pick<Alert | Monitor, 'severity' | 'critical'> & Pick<Alert, 'type' | 'resourceType'>,
): Severity {
  if (isBudget(subject)) {
    return 'warning';
  }
  return subject.severity ?? (subject.critical ? 'critical' : 'warning');
}
