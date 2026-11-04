/**
 * The console's `Alert` model, as `GET /v1/organizations/:organizationId/alerts` returns it. Budget alerts
 * come from organization monitors (`type: 'budget'`, `resourceType: 'organization'`) and measure the
 * share of the budget used, in percent.
 */
export type Alert = {
  $id: string;
  /** When the alert started firing. */
  $createdAt: string;
  $updatedAt: string;
  monitorId: string;
  /** The monitor's name when the alert fired. */
  name: string;
  status: 'firing' | 'resolved';
  /** Null while it fires. */
  resolvedAt: string | null;
  rules: string[];
  critical: boolean;
  metric: string;
  comparator: 'greaterThan' | 'greaterThanEqual' | 'lessThan' | 'lessThanEqual';
  threshold: number;
  /** Latest reading while the alert fired. */
  value: number;
  /** Reading furthest past the threshold. */
  peak: number;
  type: string;
  resourceType: string;
  /** The project ID for a project-wide monitor. */
  resourceId: string;
  /** How many times the alert was announced as firing. */
  notifications: number;
  /** Set on project alerts once the organization route returns them. */
  projectId?: string;
  projectName?: string;
};

export type AlertList = {
  total: number;
  alerts: Alert[];
};

export function isBudget(alert: Alert): boolean {
  return alert.type === 'budget' || alert.resourceType === 'organization';
}

/** The project an alert belongs to; empty for budget alerts. */
export function projectOf(alert: Alert): string {
  if (isBudget(alert)) {
    return '';
  }
  return alert.projectId ?? (alert.resourceType === 'project' ? alert.resourceId : '');
}
